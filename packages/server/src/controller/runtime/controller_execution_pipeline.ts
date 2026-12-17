import { ContractVersionRouter, WireFramer } from "../../api-contract/index.js";
import { TraceContextPropagator } from "../../execution-context/index.js";
import { SchemaRedactor } from "../../observability/index.js";
import {
  BoundaryContainmentRunner,
  createPlatformFault,
  internalFault,
  transientFault,
  validationFault,
} from "../../result-pipeline/index.js";
import { ProtocolErrorMapper } from "../protocol/protocol_error_mapper.js";
import { AuthVerifier } from "../security/auth_verifier.js";
import { AuthzEvaluator } from "../security/authz_evaluator.js";
import { IdempotencyCoordinator } from "../security/idempotency_coordinator.js";
import { RateLimiter } from "../security/rate_limiter.js";

import type { ContractProtocol } from "../../api-contract/index.js";
import type { ExecutionContextFrame } from "../../execution-context/index.js";
import type { AuthenticatedActor, TransportRequest, TransportResponse } from "../../ports/index.js";
import type { PlatformFault } from "../../result-pipeline/index.js";
import type { AnySchemaNode, SchemaParseResult } from "../../schema-engine/index.js";
import type { ControllerDefinition } from "../types/controller_definition.js";
import type { ControllerExecutionDeps } from "../types/controller_execution_deps.js";

export class ControllerExecutionPipeline {
  static readonly #DEFAULT_ALLOWED_TENANT_TIERS: readonly string[] = [
    "free",
    "starter",
    "standard",
    "growth",
    "pro",
    "business",
    "enterprise",
    "internal",
  ];

  readonly #deps: ControllerExecutionDeps;
  readonly #authVerifier: AuthVerifier;
  readonly #rateLimiter: RateLimiter;
  readonly #idempotency: IdempotencyCoordinator;
  readonly #activeConcurrency = new Map<string, number>();
  readonly #allowedTenantTiers: ReadonlyMap<string, string>;
  readonly #enforceDeadlineAbort: boolean;
  readonly #failOnAuditError: boolean;

  constructor(deps: ControllerExecutionDeps) {
    this.#deps = deps;
    this.#authVerifier = new AuthVerifier({
      ...(deps.tokenCodec === undefined ? {} : { tokenCodec: deps.tokenCodec }),
      clock: deps.clock,
      ...(deps.authOptions === undefined ? {} : { authOptions: deps.authOptions }),
    });
    this.#rateLimiter = new RateLimiter({
      ...(deps.cache === undefined ? {} : { cache: deps.cache }),
      clock: deps.clock,
      ...(deps.corsAllowlist === undefined ? {} : { corsAllowlist: deps.corsAllowlist }),
      ...(deps.corsOptions === undefined ? {} : { corsOptions: deps.corsOptions }),
      ...(deps.securityHeaders === undefined ? {} : { securityHeaders: deps.securityHeaders }),
      ...(deps.trustedProxies === undefined ? {} : { trustedProxies: deps.trustedProxies }),
      ...(deps.failClosedOnRateLimitCacheError === undefined
        ? {}
        : { failClosedOnCacheError: deps.failClosedOnRateLimitCacheError }),
    });
    this.#idempotency = new IdempotencyCoordinator({
      ...(deps.cache === undefined ? {} : { cache: deps.cache }),
      ...(deps.lockPort === undefined ? {} : { lockPort: deps.lockPort }),
      clock: deps.clock,
      ids: deps.ids,
      ...(deps.idempotencyScopeByActor === undefined
        ? {}
        : { scopeByActor: deps.idempotencyScopeByActor }),
      ...(deps.idempotencyMaxKeyLength === undefined
        ? {}
        : { maxKeyLength: deps.idempotencyMaxKeyLength }),
      ...(deps.idempotencyLockTtlMs === undefined ? {} : { lockTtlMs: deps.idempotencyLockTtlMs }),
      ...(deps.idempotencyInFlightTtlMs === undefined
        ? {}
        : { inFlightTtlMs: deps.idempotencyInFlightTtlMs }),
      ...(deps.idempotencyShouldCacheStatus === undefined
        ? {}
        : { shouldCacheStatus: deps.idempotencyShouldCacheStatus }),
      ...(deps.failClosedOnIdempotencyCacheError === undefined
        ? {}
        : { failClosedOnCacheError: deps.failClosedOnIdempotencyCacheError }),
    });
    const tiers = new Map<string, string>();
    const sourceTiers =
      deps.allowedTenantTiers ?? ControllerExecutionPipeline.#DEFAULT_ALLOWED_TENANT_TIERS;
    for (const tier of sourceTiers) {
      const trimmed = tier.trim();
      if (trimmed.length > 0) {
        tiers.set(trimmed.toLowerCase(), trimmed);
      }
    }
    this.#allowedTenantTiers = tiers;
    this.#enforceDeadlineAbort = deps.enforceDeadlineAbort ?? true;
    this.#failOnAuditError = deps.failOnAuditError ?? false;
  }

  async execute(
    controller: ControllerDefinition,
    resolvedDeps: Readonly<Record<string, unknown>>,
    request: TransportRequest,
  ): Promise<TransportResponse> {
    const { contract } = controller;
    const normalizedHeaders = ControllerExecutionPipeline.#normalizeHeaders(request.headers);
    const normalizedRequest: TransportRequest = { ...request, headers: normalizedHeaders };
    let fallbackCorrelationId = "";

    try {
      const prepared = await this.#prepareRequest(controller, resolvedDeps, normalizedRequest);
      if (!prepared.ok) {
        return prepared.errorResponse;
      }

      const {
        routeKey,
        inboundTrace,
        responseHeaders,
        actor,
        tenantId,
        parsedInput,
        depsRecord,
        frame,
        abortController,
        cleanup,
      } = prepared;
      fallbackCorrelationId = inboundTrace.correlationId;

      try {
        if (this.#enforceDeadlineAbort && abortController.signal.aborted) {
          return this.#mapError({
            error: transientFault("DEADLINE_EXCEEDED", "Request was aborted or deadline exceeded."),
            protocol: contract.protocol,
            path: normalizedRequest.path,
            correlationId: inboundTrace.correlationId,
            securityHeaders: responseHeaders,
          });
        }

        const actorId =
          actor !== null && actor.subjectId !== "anonymous"
            ? actor.subjectId
            : normalizedRequest.remoteIp;

        return await this.#deps.ambientContext.run(frame, async () => {
          const idemRes = await this.#idempotency.execute({
            routeKey,
            policy: contract.idempotency,
            idempotencyKey: frame.idempotencyKey ?? undefined,
            tenantId,
            actorId,
            method: normalizedRequest.method,
            path: normalizedRequest.path,
            signal: abortController.signal,
            responseHeaders,
            validatedInput: parsedInput,
            runHandler: async (): Promise<TransportResponse> => {
              const handlerPromise = this.#deps.instrumentor.traceResult(
                { layer: "controller", operation: controller.name },
                async () =>
                  BoundaryContainmentRunner.run(
                    {
                      layer: "controller",
                      operation: controller.name,
                      correlationId: inboundTrace.correlationId,
                      redactMessage: SchemaRedactor.redactFreeformString,
                      onUnhandledException: (details) => {
                        this.#safeLog({
                          level: "error",
                          message: `Unhandled exception in controller "${details.operation}": ${details.redactedMessage}`,
                          correlationId: inboundTrace.correlationId,
                          traceId: inboundTrace.traceId,
                          spanId: inboundTrace.spanId,
                          operation: controller.name,
                          fields: { errorName: details.errorName },
                        });
                      },
                    },
                    async () =>
                      controller.handle({
                        input: parsedInput,
                        deps: depsRecord,
                        context: frame,
                        request: normalizedRequest,
                      }),
                  ),
              );

              const raced = this.#enforceDeadlineAbort
                ? await ControllerExecutionPipeline.#raceWithAbort(
                    handlerPromise,
                    abortController.signal,
                  )
                : { aborted: false as const, value: await handlerPromise };

              if (raced.aborted) {
                return this.#mapError({
                  error: transientFault(
                    "DEADLINE_EXCEEDED",
                    `Request deadline (${inboundTrace.timeoutMs}ms) exceeded.`,
                  ),
                  protocol: contract.protocol,
                  path: normalizedRequest.path,
                  correlationId: inboundTrace.correlationId,
                  securityHeaders: responseHeaders,
                });
              }

              const result = raced.value;
              if (!result.ok) {
                return this.#mapError({
                  error: result.error,
                  protocol: contract.protocol,
                  path: normalizedRequest.path,
                  correlationId: inboundTrace.correlationId,
                  securityHeaders: responseHeaders,
                });
              }

              // Egress validation & unknown-field stripping (contained)
              const egressParse = this.#safeParseSchema(
                contract.output,
                result.value,
                controller.name,
                "egress",
                inboundTrace,
              );
              if (egressParse.threw) {
                return this.#mapError({
                  error: internalFault(inboundTrace.correlationId),
                  protocol: contract.protocol,
                  path: normalizedRequest.path,
                  correlationId: inboundTrace.correlationId,
                  securityHeaders: responseHeaders,
                });
              }
              const egressValidated = egressParse.result;
              if (!egressValidated.ok) {
                this.#safeLog({
                  level: "error",
                  message: `Egress schema validation failed on "${controller.name}".`,
                  correlationId: inboundTrace.correlationId,
                  traceId: inboundTrace.traceId,
                  spanId: inboundTrace.spanId,
                  operation: controller.name,
                  fields: { issues: egressValidated.error },
                });
                return this.#mapError({
                  error: internalFault(inboundTrace.correlationId),
                  protocol: contract.protocol,
                  path: normalizedRequest.path,
                  correlationId: inboundTrace.correlationId,
                  securityHeaders: responseHeaders,
                });
              }

              if (contract.audit === true) {
                const auditedOk = await this.#safeAuditRecord({
                  action: controller.name,
                  entityId: inboundTrace.correlationId,
                  afterValue: egressValidated.value,
                  outputSchema: contract.output,
                  inboundTrace,
                });
                if (!auditedOk && this.#failOnAuditError) {
                  return this.#mapError({
                    error: internalFault(inboundTrace.correlationId),
                    protocol: contract.protocol,
                    path: normalizedRequest.path,
                    correlationId: inboundTrace.correlationId,
                    securityHeaders: responseHeaders,
                  });
                }
              }

              return this.#buildSuccessResponse({
                controller,
                validatedOutput: egressValidated.value,
                responseHeaders,
                normalizedHeaders,
                actor,
              });
            },
          });

          if (!idemRes.ok) {
            return this.#mapError({
              error: idemRes.error,
              protocol: contract.protocol,
              path: normalizedRequest.path,
              correlationId: inboundTrace.correlationId,
              securityHeaders: responseHeaders,
            });
          }
          return idemRes.value;
        });
      } finally {
        cleanup();
      }
    } catch (error) {
      const correlationId =
        fallbackCorrelationId.length > 0 ? fallbackCorrelationId : this.#deps.ids.nextId();
      const rawMsg = error instanceof Error ? error.message : String(error);
      this.#safeLog({
        level: "error",
        message: `Contained unexpected pipeline failure in "${controller.name}": ${SchemaRedactor.redactFreeformString(rawMsg)}`,
        correlationId,
        traceId: "",
        spanId: "",
        operation: controller.name,
      });
      return this.#mapError({
        error: internalFault(correlationId),
        protocol: contract.protocol,
        path: normalizedRequest.path,
        correlationId,
        securityHeaders: this.#rateLimiter.buildSecurityHeaders(normalizedHeaders["origin"]),
      });
    }
  }

  async *executeStream(
    controller: ControllerDefinition,
    resolvedDeps: Readonly<Record<string, unknown>>,
    request: TransportRequest,
  ): AsyncIterable<unknown> {
    const { contract } = controller;
    const normalizedHeaders = ControllerExecutionPipeline.#normalizeHeaders(request.headers);
    const normalizedRequest: TransportRequest = { ...request, headers: normalizedHeaders };

    let preparedResult:
      | { readonly ok: false; readonly errorResponse: TransportResponse }
      | {
          readonly ok: true;
          readonly routeKey: string;
          readonly inboundTrace: ReturnType<typeof TraceContextPropagator.parseInbound>;
          readonly responseHeaders: Record<string, string>;
          readonly actor: AuthenticatedActor | null;
          readonly tenantId: string | null;
          readonly parsedInput: unknown;
          readonly depsRecord: Record<string, unknown>;
          readonly frame: ExecutionContextFrame;
          readonly abortController: AbortController;
          readonly cleanup: () => void;
        };
    try {
      preparedResult = await this.#prepareRequest(controller, resolvedDeps, normalizedRequest);
    } catch (error) {
      const correlationId = this.#deps.ids.nextId();
      const rawMsg = error instanceof Error ? error.message : String(error);
      this.#safeLog({
        level: "error",
        message: `Contained stream pipeline preparation failure in "${controller.name}": ${SchemaRedactor.redactFreeformString(rawMsg)}`,
        correlationId,
        traceId: "",
        spanId: "",
        operation: controller.name,
      });
      yield this.#mapError({
        error: internalFault(correlationId),
        protocol: contract.protocol,
        path: normalizedRequest.path,
        correlationId,
        securityHeaders: this.#rateLimiter.buildSecurityHeaders(normalizedHeaders["origin"]),
      }).body;
      return;
    }

    if (!preparedResult.ok) {
      yield preparedResult.errorResponse.body;
      return;
    }

    const {
      inboundTrace,
      responseHeaders,
      parsedInput,
      depsRecord,
      frame,
      abortController,
      cleanup,
    } = preparedResult;

    const startMs = this.#deps.clock.monotonicMs();
    const spanId = TraceContextPropagator.generateSpanId();
    let streamStatus: "ok" | "error" = "ok";
    let faultClass: string | undefined;
    let yieldedCount = 0;
    let iterator: AsyncIterator<unknown> | undefined;

    try {
      const streamFn = controller.stream;
      if (streamFn === undefined) {
        streamStatus = "error";
        faultClass = "InternalFault";
        yield this.#mapError({
          error: createPlatformFault({
            code: "STREAM_HANDLER_MISSING",
            faultClass: "InternalFault",
            message: `Controller "${controller.name}" does not implement a stream handler.`,
            retryable: false,
            correlationId: inboundTrace.correlationId,
          }),
          protocol: contract.protocol,
          path: normalizedRequest.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders: responseHeaders,
        }).body;
        return;
      }

      if (this.#enforceDeadlineAbort && abortController.signal.aborted) {
        streamStatus = "error";
        faultClass = "TransientInfrastructureFault";
        yield this.#mapError({
          error: transientFault("DEADLINE_EXCEEDED", "Stream request was aborted or timed out."),
          protocol: contract.protocol,
          path: normalizedRequest.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders: responseHeaders,
        }).body;
        return;
      }

      const streamFrame: ExecutionContextFrame = { ...frame, parentSpanId: frame.spanId, spanId };

      const underlying = this.#deps.ambientContext.run(streamFrame, () =>
        streamFn({
          input: parsedInput,
          deps: depsRecord,
          context: streamFrame,
          request: normalizedRequest,
        }),
      );
      iterator = underlying[Symbol.asyncIterator]();

      while (true) {
        const nextPromise = this.#deps.ambientContext.run(streamFrame, async () => {
          if (iterator === undefined) {
            return { done: true as const, value: undefined };
          }
          return iterator.next();
        });

        const stepPromise = this.#enforceDeadlineAbort
          ? ControllerExecutionPipeline.#raceWithAbort(nextPromise, abortController.signal)
          : (async (): Promise<{
              readonly aborted: false;
              readonly value: IteratorResult<unknown>;
            }> => ({ aborted: false, value: await nextPromise }))();
        // oxlint-disable-next-line no-await-in-loop
        const raced = await stepPromise;

        if (raced.aborted) {
          streamStatus = "error";
          faultClass = "TransientInfrastructureFault";
          yield this.#mapError({
            error: transientFault(
              "DEADLINE_EXCEEDED",
              `Stream deadline (${inboundTrace.timeoutMs}ms) exceeded.`,
            ),
            protocol: contract.protocol,
            path: normalizedRequest.path,
            correlationId: inboundTrace.correlationId,
            securityHeaders: responseHeaders,
          }).body;
          return;
        }

        if (raced.value.done === true) {
          break;
        }

        const egressParse = this.#safeParseSchema(
          contract.output,
          raced.value.value,
          controller.name,
          "egress",
          inboundTrace,
        );
        if (egressParse.threw) {
          streamStatus = "error";
          faultClass = "InternalFault";
          yield this.#mapError({
            error: internalFault(inboundTrace.correlationId),
            protocol: contract.protocol,
            path: normalizedRequest.path,
            correlationId: inboundTrace.correlationId,
            securityHeaders: responseHeaders,
          }).body;
          return;
        }
        const egressValidated = egressParse.result;
        if (!egressValidated.ok) {
          streamStatus = "error";
          faultClass = "InternalFault";
          this.#safeLog({
            level: "error",
            message: `Stream egress schema validation failed on "${controller.name}".`,
            correlationId: inboundTrace.correlationId,
            traceId: inboundTrace.traceId,
            spanId,
            operation: controller.name,
            fields: { issues: egressValidated.error },
          });
          yield this.#mapError({
            error: internalFault(inboundTrace.correlationId),
            protocol: contract.protocol,
            path: normalizedRequest.path,
            correlationId: inboundTrace.correlationId,
            securityHeaders: responseHeaders,
          }).body;
          return;
        }

        yieldedCount += 1;
        yield egressValidated.value;
      }

      if (contract.audit === true) {
        const auditedOk = await this.#deps.ambientContext.run(streamFrame, async () =>
          this.#safeAuditRecord({
            action: controller.name,
            entityId: inboundTrace.correlationId,
            afterValue: { streamedItems: yieldedCount },
            outputSchema: undefined,
            inboundTrace,
          }),
        );
        if (!auditedOk && this.#failOnAuditError) {
          streamStatus = "error";
          faultClass = "InternalFault";
          yield this.#mapError({
            error: internalFault(inboundTrace.correlationId),
            protocol: contract.protocol,
            path: normalizedRequest.path,
            correlationId: inboundTrace.correlationId,
            securityHeaders: responseHeaders,
          }).body;
        }
      }
    } catch (error) {
      streamStatus = "error";
      faultClass = "InternalFault";
      const rawMsg = error instanceof Error ? error.message : String(error);
      this.#safeLog({
        level: "error",
        message: `Unhandled exception in stream controller "${controller.name}": ${SchemaRedactor.redactFreeformString(rawMsg)}`,
        correlationId: inboundTrace.correlationId,
        traceId: inboundTrace.traceId,
        spanId,
        operation: controller.name,
      });
      yield this.#mapError({
        error: internalFault(inboundTrace.correlationId),
        protocol: contract.protocol,
        path: normalizedRequest.path,
        correlationId: inboundTrace.correlationId,
        securityHeaders: responseHeaders,
      }).body;
    } finally {
      if (iterator?.return !== undefined) {
        try {
          await this.#deps.ambientContext.run(frame, async () => {
            await iterator?.return?.();
          });
        } catch {
          // Best-effort iterator teardown.
        }
      }
      const durationMs = Math.max(0, this.#deps.clock.monotonicMs() - startMs);
      this.#recordStreamTelemetry({
        operation: controller.name,
        traceId: inboundTrace.traceId,
        spanId,
        parentSpanId: frame.spanId,
        tenantTier: frame.tenantTier,
        startMs,
        durationMs,
        status: streamStatus,
        ...(faultClass === undefined ? {} : { faultClass }),
      });
      cleanup();
    }
  }

  async #prepareRequest(
    controller: ControllerDefinition,
    resolvedDeps: Readonly<Record<string, unknown>>,
    normalizedRequest: TransportRequest,
  ): Promise<
    | { readonly ok: false; readonly errorResponse: TransportResponse }
    | {
        readonly ok: true;
        readonly routeKey: string;
        readonly inboundTrace: ReturnType<typeof TraceContextPropagator.parseInbound>;
        readonly responseHeaders: Record<string, string>;
        readonly actor: AuthenticatedActor | null;
        readonly tenantId: string | null;
        readonly parsedInput: unknown;
        readonly depsRecord: Record<string, unknown>;
        readonly frame: ExecutionContextFrame;
        readonly abortController: AbortController;
        readonly cleanup: () => void;
      }
  > {
    const { contract } = controller;
    const normalizedHeaders = normalizedRequest.headers;
    const inboundTrace = TraceContextPropagator.parseInbound(
      normalizedHeaders,
      contract.timeoutMs ?? 30_000,
    );
    const securityHeaders = this.#rateLimiter.buildSecurityHeaders(normalizedHeaders["origin"]);

    // 1. Event-loop lag shedding
    let overloaded: boolean;
    try {
      overloaded = this.#deps.isOverloaded?.() === true;
    } catch {
      overloaded = false;
    }
    if (overloaded) {
      const jitterMs = 100 + Math.floor(Math.random() * 400);
      return {
        ok: false,
        errorResponse: this.#mapError({
          error: transientFault(
            "EVENT_LOOP_OVERLOADED",
            "Service temporarily overloaded; shedding request.",
            jitterMs,
          ),
          protocol: contract.protocol,
          path: normalizedRequest.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders,
        }),
      };
    }

    // 2. Ingress defense: header budget, body size, MIME type, version lifecycle
    const headerBytes = ControllerExecutionPipeline.#measureHeaderBytes(normalizedHeaders);
    const maxHeaderBytes = contract.limits?.maxHeaderBytes ?? 32_768;
    if (headerBytes > maxHeaderBytes) {
      return {
        ok: false,
        errorResponse: this.#mapError({
          error: createPlatformFault({
            code: "HEADERS_TOO_LARGE",
            faultClass: "ValidationFault",
            message: "Request headers exceed configured budget.",
            retryable: false,
            fieldErrors: [
              {
                path: "headers",
                code: "HEADERS_TOO_LARGE",
                message: `Headers exceed ${maxHeaderBytes} bytes.`,
              },
            ],
          }),
          protocol: contract.protocol,
          path: normalizedRequest.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders,
        }),
      };
    }

    const maxBodyBytes = contract.limits?.maxBodyBytes ?? 1_048_576;
    if (normalizedRequest.rawBodyBytes > maxBodyBytes) {
      return {
        ok: false,
        errorResponse: this.#mapError({
          error: createPlatformFault({
            code: "PAYLOAD_TOO_LARGE",
            faultClass: "ValidationFault",
            message: `Request body (${normalizedRequest.rawBodyBytes} bytes) exceeds limit of ${maxBodyBytes} bytes.`,
            retryable: false,
          }),
          protocol: contract.protocol,
          path: normalizedRequest.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders,
        }),
      };
    }

    const allowedMimes = contract.limits?.allowedMimeTypes;
    const contentType = normalizedHeaders["content-type"];
    if (allowedMimes !== undefined && allowedMimes.length > 0) {
      if (contentType === undefined || contentType.trim().length === 0) {
        if (normalizedRequest.rawBodyBytes > 0) {
          return {
            ok: false,
            errorResponse: this.#mapError({
              error: createPlatformFault({
                code: "UNSUPPORTED_MEDIA_TYPE",
                faultClass: "ValidationFault",
                message: "Missing Content-Type header for non-empty request body.",
                retryable: false,
              }),
              protocol: contract.protocol,
              path: normalizedRequest.path,
              correlationId: inboundTrace.correlationId,
              securityHeaders,
            }),
          };
        }
      } else {
        const baseMime = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
        if (!allowedMimes.some((mime) => mime.toLowerCase() === baseMime)) {
          return {
            ok: false,
            errorResponse: this.#mapError({
              error: createPlatformFault({
                code: "UNSUPPORTED_MEDIA_TYPE",
                faultClass: "ValidationFault",
                message: `Unsupported Content-Type "${baseMime}".`,
                retryable: false,
              }),
              protocol: contract.protocol,
              path: normalizedRequest.path,
              correlationId: inboundTrace.correlationId,
              securityHeaders,
            }),
          };
        }
      }
    }

    const requestedVersion = ContractVersionRouter.resolveRequestedVersion({
      path: normalizedRequest.path,
      headers: normalizedHeaders,
    });
    const versionRes = ContractVersionRouter.checkLifecycle(
      contract,
      requestedVersion,
      this.#deps.clock.nowMs(),
    );
    if (!versionRes.ok) {
      return {
        ok: false,
        errorResponse: this.#mapError({
          error: versionRes.error,
          protocol: contract.protocol,
          path: normalizedRequest.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders,
        }),
      };
    }

    // 3. Authentication (fail-closed)
    const authRes = await this.#authVerifier.verify(contract.auth, normalizedRequest);
    if (!authRes.ok) {
      return {
        ok: false,
        errorResponse: this.#mapError({
          error: authRes.error,
          protocol: contract.protocol,
          path: normalizedRequest.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders: { ...securityHeaders, ...versionRes.value },
        }),
      };
    }
    const { actor, tenantId } = authRes.value;

    // 4. Rate limiting (before concurrency slot acquisition to prevent unauthenticated DoS)
    const routeKey = `${contract.protocol}:${contract.method ?? "CALL"}:${contract.path}`;
    const rateRes = await this.#rateLimiter.check({
      routeKey,
      policy: contract.rateLimit,
      request: normalizedRequest,
      tenantId,
      actor,
    });
    if (!rateRes.ok) {
      return {
        ok: false,
        errorResponse: this.#mapError({
          error: rateRes.error,
          protocol: contract.protocol,
          path: normalizedRequest.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders: { ...securityHeaders, ...versionRes.value },
        }),
      };
    }

    // 5. Route concurrency slot acquisition (after auth & rate limit)
    const maxConcurrency = contract.limits?.maxConcurrency;
    const currentConcurrent = this.#activeConcurrency.get(routeKey) ?? 0;
    if (maxConcurrency !== undefined && currentConcurrent >= maxConcurrency) {
      return {
        ok: false,
        errorResponse: this.#mapError({
          error: transientFault(
            "ROUTE_CONCURRENCY_EXCEEDED",
            "Route concurrency limit exceeded.",
            150,
          ),
          protocol: contract.protocol,
          path: normalizedRequest.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders: { ...securityHeaders, ...versionRes.value, ...rateRes.value },
        }),
      };
    }
    this.#activeConcurrency.set(routeKey, currentConcurrent + 1);

    let concurrencyReleased = false;
    const releaseConcurrency = (): void => {
      if (concurrencyReleased) {
        return;
      }
      concurrencyReleased = true;
      const remaining = (this.#activeConcurrency.get(routeKey) ?? 1) - 1;
      if (remaining <= 0) {
        this.#activeConcurrency.delete(routeKey);
      } else {
        this.#activeConcurrency.set(routeKey, remaining);
      }
    };

    try {
      const responseHeaders: Record<string, string> = {
        ...securityHeaders,
        ...versionRes.value,
        ...rateRes.value,
        "x-correlation-id": inboundTrace.correlationId,
        ...(contract.cacheControl === undefined ? {} : { "cache-control": contract.cacheControl }),
      };

      // Optional wire deserialization if transport provided rawBody without parsed body
      let effectiveRequest = normalizedRequest;
      if (
        normalizedRequest.body === undefined &&
        normalizedRequest.rawBody !== undefined &&
        normalizedRequest.rawBody.byteLength > 0
      ) {
        try {
          const decodedBody = WireFramer.deserialize(normalizedRequest.rawBody, contentType, {
            maxBodyBytes,
          });
          effectiveRequest = { ...normalizedRequest, body: decodedBody };
        } catch {
          releaseConcurrency();
          return {
            ok: false,
            errorResponse: this.#mapError({
              error: validationFault(
                [
                  {
                    path: "body",
                    code: "INVALID_PAYLOAD_ENCODING",
                    message: "Failed to decode request payload for declared Content-Type.",
                  },
                ],
                "Request payload could not be decoded.",
              ),
              protocol: contract.protocol,
              path: normalizedRequest.path,
              correlationId: inboundTrace.correlationId,
              securityHeaders: responseHeaders,
            }),
          };
        }
      }

      // 6. Strict ingress validation & unknown-field stripping (contained)
      const mergedRawInput = ControllerExecutionPipeline.#assembleRawInput(
        effectiveRequest,
        contract.input,
      );
      const parsedInputRes = this.#safeParseSchema(
        contract.input,
        mergedRawInput,
        controller.name,
        "ingress",
        inboundTrace,
      );
      if (parsedInputRes.threw) {
        releaseConcurrency();
        return {
          ok: false,
          errorResponse: this.#mapError({
            error: internalFault(inboundTrace.correlationId),
            protocol: contract.protocol,
            path: normalizedRequest.path,
            correlationId: inboundTrace.correlationId,
            securityHeaders: responseHeaders,
          }),
        };
      }
      if (!parsedInputRes.result.ok) {
        releaseConcurrency();
        return {
          ok: false,
          errorResponse: this.#mapError({
            error: validationFault(
              parsedInputRes.result.error,
              "Ingress schema validation failed.",
            ),
            protocol: contract.protocol,
            path: normalizedRequest.path,
            correlationId: inboundTrace.correlationId,
            securityHeaders: responseHeaders,
          }),
        };
      }

      const parsedInputValue = parsedInputRes.result.value;

      // 7. Authorization (RBAC / Scopes / ABAC - runs customAuthorize even on public routes)
      const authzRes = await AuthzEvaluator.evaluate({
        policy: contract.auth,
        actor,
        tenantId,
        ...(this.#deps.exposeAuthzDetails === undefined
          ? {}
          : { exposeAuthzDetails: this.#deps.exposeAuthzDetails }),
        ...(controller.authorize === undefined
          ? {}
          : {
              customAuthorize: async () =>
                (await controller.authorize?.({ actor, tenantId, input: parsedInputValue })) ===
                true,
            }),
      });
      if (!authzRes.ok) {
        releaseConcurrency();
        return {
          ok: false,
          errorResponse: this.#mapError({
            error: authzRes.error,
            protocol: contract.protocol,
            path: normalizedRequest.path,
            correlationId: inboundTrace.correlationId,
            securityHeaders: responseHeaders,
          }),
        };
      }

      // 8. Validate injected dependencies cleanly
      const depsRecord: Record<string, unknown> = {};
      for (const [key, descriptor] of Object.entries(controller.inject)) {
        if (
          !Object.hasOwn(resolvedDeps, descriptor.name) ||
          resolvedDeps[descriptor.name] === undefined
        ) {
          releaseConcurrency();
          this.#safeLog({
            level: "error",
            message: `Missing injected dependency "${descriptor.name}" for controller "${controller.name}".`,
            correlationId: inboundTrace.correlationId,
            traceId: inboundTrace.traceId,
            spanId: inboundTrace.spanId,
            operation: controller.name,
          });
          return {
            ok: false,
            errorResponse: this.#mapError({
              error: internalFault(inboundTrace.correlationId),
              protocol: contract.protocol,
              path: normalizedRequest.path,
              correlationId: inboundTrace.correlationId,
              securityHeaders: responseHeaders,
            }),
          };
        }
        depsRecord[key] = resolvedDeps[descriptor.name];
      }

      // 9. Ambient Execution Context & Deadline AbortSignal
      const abortController = new AbortController();
      const onRequestAbort = (): void => {
        abortController.abort(normalizedRequest.signal.reason);
      };
      if (normalizedRequest.signal.aborted) {
        abortController.abort(normalizedRequest.signal.reason);
      } else {
        normalizedRequest.signal.addEventListener("abort", onRequestAbort, { once: true });
      }
      const timeoutTimer = setTimeout(() => {
        abortController.abort(new Error(`Request timeout (${inboundTrace.timeoutMs}ms) exceeded.`));
      }, inboundTrace.timeoutMs);

      const idempotencyKey = normalizedHeaders["idempotency-key"] ?? null;
      const tenantTier = this.#resolveTenantTier(
        actor,
        tenantId,
        normalizedHeaders["x-tenant-tier"],
      );
      const frame: ExecutionContextFrame = {
        correlationId: inboundTrace.correlationId,
        traceId: inboundTrace.traceId,
        spanId: inboundTrace.spanId,
        ...(inboundTrace.parentSpanId === undefined
          ? {}
          : { parentSpanId: inboundTrace.parentSpanId }),
        traceFlags: inboundTrace.traceFlags,
        ...(inboundTrace.tracestate === undefined ? {} : { tracestate: inboundTrace.tracestate }),
        ...(inboundTrace.baggage === undefined ? {} : { baggage: inboundTrace.baggage }),
        tenantId,
        tenantTier,
        actor,
        deadlineSignal: abortController.signal,
        deadlineAtMonotonicMs: this.#deps.clock.monotonicMs() + inboundTrace.timeoutMs,
        idempotencyKey,
        activeTransaction: null,
        isPublicRoute: contract.auth !== undefined && !contract.auth.required,
        recentWrites: new Map(),
        fencingTokens: new Map(),
      };

      const cleanup = (): void => {
        clearTimeout(timeoutTimer);
        normalizedRequest.signal.removeEventListener("abort", onRequestAbort);
        releaseConcurrency();
      };

      return {
        ok: true,
        routeKey,
        inboundTrace,
        responseHeaders,
        actor,
        tenantId,
        parsedInput: parsedInputValue,
        depsRecord,
        frame,
        abortController,
        cleanup,
      };
    } catch (error) {
      releaseConcurrency();
      throw error;
    }
  }

  #buildSuccessResponse(input: {
    readonly controller: ControllerDefinition;
    readonly validatedOutput: unknown;
    readonly responseHeaders: Readonly<Record<string, string>>;
    readonly normalizedHeaders: Readonly<Record<string, string>>;
    readonly actor: AuthenticatedActor | null;
  }): TransportResponse {
    const { contract } = input.controller;
    const headers: Record<string, string> = { ...input.responseHeaders };
    const acceptHeader = input.normalizedHeaders["accept"];
    const encoding = WireFramer.negotiateEncoding(acceptHeader);

    let body: unknown = input.validatedOutput;
    let payloadByteLength: number;

    if (encoding === "cbor") {
      const framed = WireFramer.serialize(input.validatedOutput, "cbor");
      headers["content-type"] = framed.contentType;
      headers["vary"] = ControllerExecutionPipeline.#appendVary(headers["vary"], "Accept");
      body = framed.bytes;
      payloadByteLength = framed.bytes.byteLength;
    } else if (encoding === "protobuf") {
      headers["content-type"] = "application/x-protobuf+json";
      headers["vary"] = ControllerExecutionPipeline.#appendVary(headers["vary"], "Accept");
      payloadByteLength =
        contract.compression === undefined
          ? 0
          : Buffer.byteLength(JSON.stringify(input.validatedOutput ?? null), "utf8");
    } else {
      headers["content-type"] = "application/json; charset=utf-8";
      payloadByteLength =
        contract.compression === undefined
          ? 0
          : Buffer.byteLength(JSON.stringify(input.validatedOutput ?? null), "utf8");
    }

    if (contract.compression !== undefined) {
      const isAuthenticated = input.actor !== null && input.actor.authMethod !== "anonymous";
      const hasCookie =
        input.normalizedHeaders["cookie"] !== undefined &&
        input.normalizedHeaders["cookie"].trim().length > 0;
      const compressionAlgo = WireFramer.shouldCompress({
        contract,
        isAuthenticated,
        payloadByteLength,
        ...(input.normalizedHeaders["accept-encoding"] === undefined
          ? {}
          : { acceptEncoding: input.normalizedHeaders["accept-encoding"] }),
        hasCookie,
      });

      headers["x-compression-policy"] = compressionAlgo;
      if (compressionAlgo === "identity") {
        const breachProtected =
          !contract.compression.enabled ||
          contract.compression.containsDynamicSecrets === true ||
          ((isAuthenticated || hasCookie) && contract.compression.containsDynamicSecrets !== false);
        if (breachProtected) {
          headers["cache-control"] = ControllerExecutionPipeline.#ensureNoTransform(
            headers["cache-control"],
            isAuthenticated || hasCookie,
          );
        }
      } else {
        headers["vary"] = ControllerExecutionPipeline.#appendVary(
          headers["vary"],
          "Accept-Encoding",
        );
      }
    }

    return { statusCode: input.controller.successStatusCode ?? 200, headers, body };
  }

  #mapError(input: {
    readonly error: string | PlatformFault;
    readonly protocol: ContractProtocol;
    readonly path: string;
    readonly correlationId: string;
    readonly securityHeaders: Readonly<Record<string, string>>;
  }): TransportResponse {
    return ProtocolErrorMapper.toResponse({
      error: input.error,
      protocol: input.protocol,
      path: input.path,
      correlationId: input.correlationId,
      securityHeaders: input.securityHeaders,
      ...(this.#deps.exposeErrorDetails === undefined
        ? {}
        : { exposeErrorDetails: this.#deps.exposeErrorDetails }),
      ...(this.#deps.problemBaseUri === undefined
        ? {}
        : { problemBaseUri: this.#deps.problemBaseUri }),
    });
  }

  #resolveTenantTier(
    actor: AuthenticatedActor | null,
    tenantId: string | null,
    headerTier: string | undefined,
  ): string {
    if (this.#deps.tenantTierResolver !== undefined) {
      try {
        const resolved = this.#deps.tenantTierResolver({ actor, tenantId, headerTier });
        const trimmed = resolved.trim();
        if (trimmed.length > 0) {
          if (this.#deps.allowedTenantTiers !== undefined) {
            return this.#allowedTenantTiers.get(trimmed.toLowerCase()) ?? "standard";
          }
          return trimmed;
        }
      } catch {
        return "standard";
      }
      return "standard";
    }

    const actorTier =
      typeof actor?.attributes["tenantTier"] === "string"
        ? actor.attributes["tenantTier"]
        : undefined;
    const rawCandidate = actorTier ?? headerTier;
    if (rawCandidate === undefined) {
      return "standard";
    }
    return this.#allowedTenantTiers.get(rawCandidate.trim().toLowerCase()) ?? "standard";
  }

  #safeParseSchema(
    schemaNode: AnySchemaNode,
    value: unknown,
    operation: string,
    phase: "ingress" | "egress",
    inboundTrace: {
      readonly correlationId: string;
      readonly traceId: string;
      readonly spanId: string;
    },
  ):
    | { readonly threw: false; readonly result: SchemaParseResult<unknown> }
    | { readonly threw: true } {
    try {
      return { threw: false, result: schemaNode.parse(value) };
    } catch (error) {
      const rawMsg = error instanceof Error ? error.message : String(error);
      this.#safeLog({
        level: "error",
        message: `Uncaught exception during ${phase} schema parse on "${operation}": ${SchemaRedactor.redactFreeformString(rawMsg)}`,
        correlationId: inboundTrace.correlationId,
        traceId: inboundTrace.traceId,
        spanId: inboundTrace.spanId,
        operation,
      });
      return { threw: true };
    }
  }

  async #safeAuditRecord(input: {
    readonly action: string;
    readonly entityId: string;
    readonly afterValue: unknown;
    readonly outputSchema: AnySchemaNode | undefined;
    readonly inboundTrace: {
      readonly correlationId: string;
      readonly traceId: string;
      readonly spanId: string;
    };
  }): Promise<boolean> {
    try {
      const redactedAfter = SchemaRedactor.redactBySchema(input.afterValue, input.outputSchema);
      await this.#deps.audit.record({
        action: input.action,
        entityType: "controller",
        entityId: input.entityId,
        after: redactedAfter,
      });
      return true;
    } catch (error) {
      const rawMsg = error instanceof Error ? error.message : String(error);
      this.#safeLog({
        level: "error",
        message: `Audit recording failed on "${input.action}": ${SchemaRedactor.redactFreeformString(rawMsg)}`,
        correlationId: input.inboundTrace.correlationId,
        traceId: input.inboundTrace.traceId,
        spanId: input.inboundTrace.spanId,
        operation: input.action,
      });
      return false;
    }
  }

  #safeLog(input: {
    readonly level: "debug" | "info" | "warn" | "error";
    readonly message: string;
    readonly correlationId: string;
    readonly traceId: string;
    readonly spanId: string;
    readonly operation: string;
    readonly fields?: Readonly<Record<string, unknown>>;
  }): void {
    try {
      this.#deps.telemetry.log({
        level: input.level,
        message: input.message,
        timestampIso: this.#deps.clock.nowIso(),
        correlationId: input.correlationId,
        traceId: input.traceId,
        spanId: input.spanId,
        layer: "controller",
        operation: input.operation,
        fields: input.fields ?? {},
      });
    } catch {
      // Never allow telemetry failures to escape controller containment.
    }
  }

  #recordStreamTelemetry(input: {
    readonly operation: string;
    readonly traceId: string;
    readonly spanId: string;
    readonly parentSpanId: string;
    readonly tenantTier: string;
    readonly startMs: number;
    readonly durationMs: number;
    readonly status: "ok" | "error";
    readonly faultClass?: string;
  }): void {
    const metricLabels: Record<string, string> = {
      layer: "controller",
      operation: input.operation,
      tenantTier: input.tenantTier,
      status: input.status,
      ...(input.faultClass === undefined ? {} : { faultClass: input.faultClass }),
    };
    try {
      this.#deps.telemetry.recordSpan({
        traceId: input.traceId,
        spanId: input.spanId,
        parentSpanId: input.parentSpanId,
        name: `controller.${input.operation}`,
        layer: "controller",
        operation: input.operation,
        startMonotonicMs: input.startMs,
        durationMs: input.durationMs,
        status: input.status,
        ...(input.faultClass === undefined ? {} : { faultClass: input.faultClass }),
        attributes: {
          layer: "controller",
          operation: input.operation,
          tenantTier: input.tenantTier,
          stream: true,
        },
      });
    } catch {
      // Never allow telemetry failures to disrupt stream teardown.
    }
    try {
      this.#deps.telemetry.recordHistogram(
        "platform.boundary.duration_ms",
        input.durationMs,
        metricLabels,
      );
    } catch {
      // Ignore telemetry failures.
    }
    if (input.status === "error") {
      try {
        this.#deps.telemetry.incrementCounter("platform.boundary.errors_total", 1, metricLabels);
      } catch {
        // Ignore telemetry failures.
      }
    }
  }

  static async #raceWithAbort<TValue>(
    promise: Promise<TValue>,
    signal: AbortSignal,
  ): Promise<{ readonly aborted: false; readonly value: TValue } | { readonly aborted: true }> {
    const swallow = async (): Promise<void> => {
      try {
        await promise;
      } catch {
        // Prevent unhandled rejection when request deadline aborts before handler settles.
      }
    };
    if (signal.aborted) {
      void swallow();
      return { aborted: true };
    }
    let onAbort: (() => void) | undefined;
    const abortPromise = new Promise<{ readonly aborted: true }>((resolve) => {
      onAbort = (): void => {
        void swallow();
        resolve({ aborted: true });
      };
      signal.addEventListener("abort", onAbort, { once: true });
    });
    const valuePromise = (async (): Promise<{
      readonly aborted: false;
      readonly value: TValue;
    }> => ({ aborted: false, value: await promise }))();
    try {
      return await Promise.race([valuePromise, abortPromise]);
    } finally {
      if (onAbort !== undefined) {
        signal.removeEventListener("abort", onAbort);
      }
    }
  }

  static #normalizeHeaders(
    headers: Readonly<Record<string, string>>,
  ): Readonly<Record<string, string>> {
    const normalized: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
      const lower = key.toLowerCase();
      if (lower === "__proto__" || lower === "constructor" || lower === "prototype") {
        continue;
      }
      normalized[lower] = value;
    }
    return normalized;
  }

  static #measureHeaderBytes(headers: Readonly<Record<string, string>>): number {
    let total = 0;
    for (const [key, value] of Object.entries(headers)) {
      total += Buffer.byteLength(key, "utf8") + Buffer.byteLength(value, "utf8") + 4;
    }
    return total;
  }

  static #assembleRawInput(request: TransportRequest, inputSchema: AnySchemaNode): unknown {
    const hasBodyObject =
      typeof request.body === "object" && request.body !== null && !Array.isArray(request.body);
    const hasNonObjectBody = request.body !== undefined && !hasBodyObject;

    // Preserve non-object bodies (arrays, primitives, null) even when query/params are present.
    if (hasNonObjectBody) {
      return request.body;
    }

    const hasQuery = Object.keys(request.query).length > 0;
    const hasParams = Object.keys(request.params).length > 0;

    if (!hasQuery && !hasParams && request.body !== undefined) {
      return request.body;
    }

    const shape = inputSchema.kind === "object" ? inputSchema.metadata.shape : undefined;
    const coercedQuery: Record<string, unknown> = {};
    for (const [key, raw] of Object.entries(request.query)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        continue;
      }
      const fieldSchema = shape !== undefined && Object.hasOwn(shape, key) ? shape[key] : undefined;
      coercedQuery[key] = ControllerExecutionPipeline.#coerceQueryParam(raw, fieldSchema);
    }

    // Path :params MUST take precedence over body and query to prevent IDOR.
    return { ...coercedQuery, ...(hasBodyObject ? request.body : {}), ...request.params };
  }

  static #coerceQueryParam(raw: string, fieldSchema: AnySchemaNode | undefined): unknown {
    if (fieldSchema === undefined) {
      return raw;
    }
    if (fieldSchema.kind === "boolean") {
      if (raw === "true") {
        return true;
      }
      if (raw === "false") {
        return false;
      }
      return raw;
    }
    if (fieldSchema.kind === "number" || fieldSchema.kind === "integer") {
      const trimmed = raw.trim();
      if (trimmed.length > 0) {
        const parsed = Number(trimmed);
        if (Number.isFinite(parsed)) {
          return parsed;
        }
      }
      return raw;
    }
    return raw;
  }

  static #appendVary(existing: string | undefined, token: string): string {
    if (existing === undefined || existing.trim().length === 0) {
      return token;
    }
    const existingTokens = existing.split(",").map((part) => part.trim().toLowerCase());
    if (existingTokens.includes(token.toLowerCase())) {
      return existing;
    }
    return `${existing}, ${token}`;
  }

  static #ensureNoTransform(existing: string | undefined, sensitive: boolean): string {
    if (existing === undefined || existing.trim().length === 0) {
      return sensitive ? "no-store, no-transform" : "no-transform";
    }
    const lower = existing.toLowerCase();
    if (lower.includes("no-transform")) {
      return existing;
    }
    return `${existing}, no-transform`;
  }
}
