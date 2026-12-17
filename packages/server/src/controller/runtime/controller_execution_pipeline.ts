import { ContractVersionRouter } from "../../api-contract/index.js";
import { TraceContextPropagator } from "../../execution-context/index.js";
import { SchemaRedactor } from "../../observability/index.js";
import {
  BoundaryContainmentRunner,
  internalFault,
  transientFault,
  validationFault,
} from "../../result-pipeline/index.js";
import { ProtocolErrorMapper } from "../protocol/protocol_error_mapper.js";
import { AuthVerifier } from "../security/auth_verifier.js";
import { AuthzEvaluator } from "../security/authz_evaluator.js";
import { IdempotencyCoordinator } from "../security/idempotency_coordinator.js";
import { RateLimiter } from "../security/rate_limiter.js";

import type { ExecutionContextFrame } from "../../execution-context/index.js";
import type { TransportRequest, TransportResponse } from "../../ports/index.js";
import type { ControllerDefinition } from "../types/controller_definition.js";
import type { ControllerExecutionDeps } from "../types/controller_execution_deps.js";

export class ControllerExecutionPipeline {
  readonly #deps: ControllerExecutionDeps;
  readonly #authVerifier: AuthVerifier;
  readonly #rateLimiter: RateLimiter;
  readonly #idempotency: IdempotencyCoordinator;
  readonly #activeConcurrency = new Map<string, number>();

  constructor(deps: ControllerExecutionDeps) {
    this.#deps = deps;
    this.#authVerifier = new AuthVerifier({
      ...(deps.tokenCodec === undefined ? {} : { tokenCodec: deps.tokenCodec }),
      clock: deps.clock,
      ...(deps.authOptions === undefined ? {} : { authOptions: deps.authOptions }),
    });
    this.#rateLimiter = new RateLimiter({
      ...(deps.cache === undefined ? {} : { cache: deps.cache }),
      ...(deps.corsAllowlist === undefined ? {} : { corsAllowlist: deps.corsAllowlist }),
    });
    this.#idempotency = new IdempotencyCoordinator({
      ...(deps.cache === undefined ? {} : { cache: deps.cache }),
      ...(deps.lockPort === undefined ? {} : { lockPort: deps.lockPort }),
      clock: deps.clock,
      ids: deps.ids,
    });
  }

  async execute(
    controller: ControllerDefinition,
    resolvedDeps: Readonly<Record<string, unknown>>,
    request: TransportRequest,
  ): Promise<TransportResponse> {
    const { contract } = controller;
    const inboundTrace = TraceContextPropagator.parseInbound(
      request.headers,
      contract.timeoutMs ?? 30_000,
    );
    const securityHeaders = this.#rateLimiter.buildSecurityHeaders(request.headers["origin"]);

    // 1. Event-loop lag shedding
    if (this.#deps.isOverloaded?.() === true) {
      const jitterMs = 100 + Math.floor(Math.random() * 400);
      return ProtocolErrorMapper.toResponse({
        error: transientFault(
          "EVENT_LOOP_OVERLOADED",
          "Service temporarily overloaded; shedding request.",
          jitterMs,
        ),
        protocol: contract.protocol,
        path: request.path,
        correlationId: inboundTrace.correlationId,
        securityHeaders,
      });
    }

    // 2. Ingress defense: header budget, body size, MIME type, concurrency, version lifecycle
    const headerBytes = ControllerExecutionPipeline.#measureHeaderBytes(request.headers);
    const maxHeaderBytes = contract.limits?.maxHeaderBytes ?? 32_768;
    if (headerBytes > maxHeaderBytes) {
      return ProtocolErrorMapper.toResponse({
        error: validationFault(
          [
            {
              path: "headers",
              code: "HEADERS_TOO_LARGE",
              message: `Headers exceed ${maxHeaderBytes} bytes.`,
            },
          ],
          "Request headers exceed configured budget.",
        ),
        protocol: contract.protocol,
        path: request.path,
        correlationId: inboundTrace.correlationId,
        securityHeaders,
      });
    }

    const maxBodyBytes = contract.limits?.maxBodyBytes ?? 1_048_576;
    if (request.rawBodyBytes > maxBodyBytes) {
      return ProtocolErrorMapper.toResponse({
        error: {
          code: "PAYLOAD_TOO_LARGE",
          faultClass: "ValidationFault",
          message: `Request body (${request.rawBodyBytes} bytes) exceeds limit of ${maxBodyBytes} bytes.`,
          retryable: false,
        },
        protocol: contract.protocol,
        path: request.path,
        correlationId: inboundTrace.correlationId,
        securityHeaders,
      });
    }

    const allowedMimes = contract.limits?.allowedMimeTypes;
    const contentType = request.headers["content-type"];
    if (allowedMimes !== undefined && allowedMimes.length > 0 && contentType !== undefined) {
      const baseMime = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
      if (!allowedMimes.some((mime) => mime.toLowerCase() === baseMime)) {
        return ProtocolErrorMapper.toResponse({
          error: {
            code: "UNSUPPORTED_MEDIA_TYPE",
            faultClass: "ValidationFault",
            message: `Unsupported Content-Type "${baseMime}".`,
            retryable: false,
          },
          protocol: contract.protocol,
          path: request.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders,
        });
      }
    }

    const requestedVersion = ContractVersionRouter.resolveRequestedVersion({
      path: request.path,
      headers: request.headers,
    });
    const versionRes = ContractVersionRouter.checkLifecycle(
      contract,
      requestedVersion,
      this.#deps.clock.nowMs(),
    );
    if (!versionRes.ok) {
      return ProtocolErrorMapper.toResponse({
        error: versionRes.error,
        protocol: contract.protocol,
        path: request.path,
        correlationId: inboundTrace.correlationId,
        securityHeaders,
      });
    }

    const routeKey = `${contract.protocol}:${contract.method ?? "CALL"}:${contract.path}`;
    const maxConcurrency = contract.limits?.maxConcurrency;
    const currentConcurrent = this.#activeConcurrency.get(routeKey) ?? 0;
    if (maxConcurrency !== undefined && currentConcurrent >= maxConcurrency) {
      return ProtocolErrorMapper.toResponse({
        error: transientFault(
          "ROUTE_CONCURRENCY_EXCEEDED",
          "Route concurrency limit exceeded.",
          150,
        ),
        protocol: contract.protocol,
        path: request.path,
        correlationId: inboundTrace.correlationId,
        securityHeaders: { ...securityHeaders, ...versionRes.value },
      });
    }
    this.#activeConcurrency.set(routeKey, currentConcurrent + 1);

    try {
      // 3. Authentication (fail-closed)
      const authRes = await this.#authVerifier.verify(contract.auth, request);
      if (!authRes.ok) {
        return ProtocolErrorMapper.toResponse({
          error: authRes.error,
          protocol: contract.protocol,
          path: request.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders: { ...securityHeaders, ...versionRes.value },
        });
      }
      const { actor } = authRes.value;
      const tenantId = authRes.value.tenantId ?? inboundTrace.tenantId;

      // 4. Rate limiting
      const rateRes = await this.#rateLimiter.check({
        routeKey,
        policy: contract.rateLimit,
        request,
        tenantId,
        actor,
      });
      if (!rateRes.ok) {
        return ProtocolErrorMapper.toResponse({
          error: rateRes.error,
          protocol: contract.protocol,
          path: request.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders: { ...securityHeaders, ...versionRes.value },
        });
      }

      const responseHeaders: Record<string, string> = {
        ...securityHeaders,
        ...versionRes.value,
        ...rateRes.value,
        "x-correlation-id": inboundTrace.correlationId,
        ...(contract.cacheControl === undefined ? {} : { "cache-control": contract.cacheControl }),
      };

      // 5. Strict ingress validation & unknown-field stripping
      const mergedRawInput = ControllerExecutionPipeline.#assembleRawInput(request);
      const parsedInput = contract.input.parse(mergedRawInput);
      if (!parsedInput.ok) {
        return ProtocolErrorMapper.toResponse({
          error: validationFault(parsedInput.error, "Ingress schema validation failed."),
          protocol: contract.protocol,
          path: request.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders: responseHeaders,
        });
      }

      // 6. Authorization (RBAC / Scopes / ABAC)
      const authzRes = AuthzEvaluator.evaluate({
        policy: contract.auth,
        actor,
        tenantId,
        ...(controller.authorize === undefined
          ? {}
          : {
              customAuthorize: () =>
                controller.authorize?.({ actor, tenantId, input: parsedInput.value }) === true,
            }),
      });
      if (!authzRes.ok) {
        return ProtocolErrorMapper.toResponse({
          error: authzRes.error,
          protocol: contract.protocol,
          path: request.path,
          correlationId: inboundTrace.correlationId,
          securityHeaders: responseHeaders,
        });
      }

      // 7. Ambient Execution Context & Deadline AbortSignal
      const abortController = new AbortController();
      const onRequestAbort = (): void => {
        abortController.abort(request.signal.reason);
      };
      if (request.signal.aborted) {
        abortController.abort(request.signal.reason);
      } else {
        request.signal.addEventListener("abort", onRequestAbort, { once: true });
      }
      const timeoutTimer = setTimeout(() => {
        abortController.abort(new Error(`Request timeout (${inboundTrace.timeoutMs}ms) exceeded.`));
      }, inboundTrace.timeoutMs);
      timeoutTimer.unref();

      const idempotencyKey = request.headers["idempotency-key"] ?? null;
      const frame: ExecutionContextFrame = {
        correlationId: inboundTrace.correlationId,
        traceId: inboundTrace.traceId,
        spanId: inboundTrace.spanId,
        ...(inboundTrace.parentSpanId === undefined
          ? {}
          : { parentSpanId: inboundTrace.parentSpanId }),
        tenantId,
        tenantTier: request.headers["x-tenant-tier"] ?? "standard",
        actor,
        deadlineSignal: abortController.signal,
        deadlineAtMonotonicMs: this.#deps.clock.monotonicMs() + inboundTrace.timeoutMs,
        idempotencyKey,
        activeTransaction: null,
        isPublicRoute: contract.auth !== undefined && !contract.auth.required,
        recentWrites: new Map(),
        fencingTokens: new Map(),
      };

      const depsRecord: Record<string, unknown> = {};
      for (const [key, descriptor] of Object.entries(controller.inject)) {
        depsRecord[key] = resolvedDeps[descriptor.name];
      }

      try {
        return await this.#deps.ambientContext.run(frame, async () => {
          // 8. Idempotency orchestration + 9. Contained/Instrumented execution + 10. Egress validation
          const idemRes = await this.#idempotency.execute({
            routeKey,
            policy: contract.idempotency,
            idempotencyKey: idempotencyKey ?? undefined,
            tenantId,
            validatedInput: parsedInput.value,
            runHandler: async (): Promise<TransportResponse> => {
              const result = await this.#deps.instrumentor.traceResult(
                { layer: "controller", operation: controller.name },
                async () =>
                  BoundaryContainmentRunner.run(
                    {
                      layer: "controller",
                      operation: controller.name,
                      correlationId: inboundTrace.correlationId,
                      redactMessage: SchemaRedactor.redactFreeformString,
                      onUnhandledException: (details) => {
                        this.#deps.telemetry.log({
                          level: "error",
                          message: `Unhandled exception in controller "${details.operation}": ${details.redactedMessage}`,
                          timestampIso: this.#deps.clock.nowIso(),
                          correlationId: inboundTrace.correlationId,
                          traceId: inboundTrace.traceId,
                          spanId: inboundTrace.spanId,
                          layer: "controller",
                          operation: controller.name,
                          fields: { errorName: details.errorName },
                        });
                      },
                    },
                    async () =>
                      controller.handle({
                        input: parsedInput.value,
                        deps: depsRecord,
                        context: frame,
                        request,
                      }),
                  ),
              );

              if (!result.ok) {
                return ProtocolErrorMapper.toResponse({
                  error: result.error,
                  protocol: contract.protocol,
                  path: request.path,
                  correlationId: inboundTrace.correlationId,
                  securityHeaders: responseHeaders,
                });
              }

              // 10. Egress validation & unknown-field stripping
              const egressValidated = contract.output.parse(result.value);
              if (!egressValidated.ok) {
                this.#deps.telemetry.log({
                  level: "error",
                  message: `Egress schema validation failed on "${controller.name}".`,
                  timestampIso: this.#deps.clock.nowIso(),
                  correlationId: inboundTrace.correlationId,
                  traceId: inboundTrace.traceId,
                  spanId: inboundTrace.spanId,
                  layer: "controller",
                  operation: controller.name,
                  fields: { issues: egressValidated.error },
                });
                return ProtocolErrorMapper.toResponse({
                  error: internalFault(inboundTrace.correlationId),
                  protocol: contract.protocol,
                  path: request.path,
                  correlationId: inboundTrace.correlationId,
                  securityHeaders: responseHeaders,
                });
              }

              if (contract.audit === true) {
                await this.#deps.audit.record({
                  action: controller.name,
                  entityType: "controller",
                  entityId: inboundTrace.correlationId,
                  after: SchemaRedactor.redactBySchema(egressValidated.value, contract.output),
                });
              }

              return {
                statusCode: 200,
                headers: { ...responseHeaders, "content-type": "application/json; charset=utf-8" },
                body: egressValidated.value,
              };
            },
          });

          if (!idemRes.ok) {
            return ProtocolErrorMapper.toResponse({
              error: idemRes.error,
              protocol: contract.protocol,
              path: request.path,
              correlationId: inboundTrace.correlationId,
              securityHeaders: responseHeaders,
            });
          }
          return idemRes.value;
        });
      } finally {
        clearTimeout(timeoutTimer);
        request.signal.removeEventListener("abort", onRequestAbort);
      }
    } finally {
      const remaining = (this.#activeConcurrency.get(routeKey) ?? 1) - 1;
      if (remaining <= 0) {
        this.#activeConcurrency.delete(routeKey);
      } else {
        this.#activeConcurrency.set(routeKey, remaining);
      }
    }
  }

  static #measureHeaderBytes(headers: Readonly<Record<string, string>>): number {
    let total = 0;
    for (const [key, value] of Object.entries(headers)) {
      total += Buffer.byteLength(key, "utf8") + Buffer.byteLength(value, "utf8") + 4;
    }
    return total;
  }

  static #assembleRawInput(request: TransportRequest): unknown {
    const hasBodyObject =
      typeof request.body === "object" && request.body !== null && !Array.isArray(request.body);
    const hasQuery = Object.keys(request.query).length > 0;
    const hasParams = Object.keys(request.params).length > 0;

    if (!hasQuery && !hasParams && request.body !== undefined) {
      return request.body;
    }

    const coercedQuery: Record<string, unknown> = {};
    for (const [key, raw] of Object.entries(request.query)) {
      if (raw === "true") {
        coercedQuery[key] = true;
      } else if (raw === "false") {
        coercedQuery[key] = false;
      } else {
        coercedQuery[key] = raw;
      }
    }

    return { ...coercedQuery, ...request.params, ...(hasBodyObject ? request.body : {}) };
  }
}
