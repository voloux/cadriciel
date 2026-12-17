import { createRpcClient, RpcClientCompiler, RpcClientError } from "../../rpc-client/index.js";

import type { ServiceCatalogDef } from "../../api-contract/index.js";
import type { PlatformRuntime } from "../../bootstrap/index.js";
import type { FaultClass } from "../../result-pipeline/index.js";
import type { RpcError, RpcTransport } from "../../rpc-client/index.js";
import type { ConformanceCaseResult } from "../types/conformance_case_result.js";
import type { ConformanceSuiteOptions } from "../types/conformance_suite_options.js";
import type { ConformanceSuiteResult } from "../types/conformance_suite_result.js";

export async function runRpcConformanceSuite(
  input: {
    readonly catalog: ServiceCatalogDef;
    readonly runtime: PlatformRuntime;
    readonly sampleOperation: string;
    readonly sampleParams: unknown;
    readonly authHeaders?: Readonly<Record<string, string>> | undefined;
    readonly errorCase?:
      | {
          readonly operation: string;
          readonly params: unknown;
          readonly expectedCode?: string | undefined;
        }
      | undefined;
    readonly options?: ConformanceSuiteOptions | undefined;
  },
  optionsArg?: ConformanceSuiteOptions,
): Promise<ConformanceSuiteResult> {
  const cases: ConformanceCaseResult[] = [];
  const options = optionsArg ?? input.options;

  const shouldRun = (caseName: string): boolean => {
    if (options?.filter === undefined) {
      return true;
    }
    if (typeof options.filter === "function") {
      return options.filter(caseName);
    }
    return options.filter.includes(caseName);
  };

  const runCase = async (
    name: string,
    fn: () => Promise<{ readonly passed: boolean; readonly detail?: string | undefined }>,
  ): Promise<void> => {
    if (!shouldRun(name)) {
      return;
    }
    try {
      const outcome = await fn();
      cases.push({
        name,
        passed: outcome.passed,
        ...(outcome.detail === undefined ? {} : { detail: outcome.detail }),
      });
    } catch (error) {
      cases.push({
        name,
        passed: false,
        detail: `Uncaught error: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  };

  const parseRpcError = (statusCode: number, body: unknown): RpcError => {
    if (typeof body === "object" && body !== null) {
      const code =
        "code" in body && typeof body.code === "string" ? body.code : `HTTP_${statusCode}`;
      let message = `RPC request to "${input.catalog.name}" failed with HTTP ${statusCode}.`;
      if ("detail" in body && typeof body.detail === "string") {
        message = body.detail;
      } else if ("message" in body && typeof body.message === "string") {
        message = body.message;
      }
      const rawFaultClass =
        "faultClass" in body && typeof body.faultClass === "string" ? body.faultClass : undefined;
      let faultClass: FaultClass = "InternalFault";
      if (
        rawFaultClass === "ValidationFault" ||
        rawFaultClass === "AuthorizationFault" ||
        rawFaultClass === "DomainConflict" ||
        rawFaultClass === "TransientInfrastructureFault" ||
        rawFaultClass === "InternalFault"
      ) {
        faultClass = rawFaultClass;
      } else if (statusCode === 400) {
        faultClass = "ValidationFault";
      } else if (statusCode === 401 || statusCode === 403) {
        faultClass = "AuthorizationFault";
      } else if (statusCode === 409 || statusCode === 422) {
        faultClass = "DomainConflict";
      } else if (statusCode === 429 || statusCode === 503) {
        faultClass = "TransientInfrastructureFault";
      }
      const retryable =
        "retryable" in body && typeof body.retryable === "boolean"
          ? body.retryable
          : faultClass === "TransientInfrastructureFault";
      const retryAfterMs =
        "retryAfterMs" in body && typeof body.retryAfterMs === "number"
          ? body.retryAfterMs
          : undefined;
      const correlationId =
        "correlationId" in body && typeof body.correlationId === "string"
          ? body.correlationId
          : undefined;

      return {
        code,
        faultClass,
        message,
        statusCode,
        retryable,
        ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
        ...(correlationId === undefined ? {} : { correlationId }),
      };
    }

    return {
      code: `HTTP_${statusCode}`,
      faultClass: statusCode >= 500 ? "TransientInfrastructureFault" : "InternalFault",
      message: `RPC request to "${input.catalog.name}" failed with HTTP ${statusCode}.`,
      statusCode,
      retryable: statusCode === 429 || statusCode === 503,
    };
  };

  const inProcessTransport: RpcTransport = {
    send: async (req) => {
      const paramObj: Record<string, unknown> =
        typeof req.params === "object" && req.params !== null && !Array.isArray(req.params)
          ? { ...req.params }
          : {};
      const consumedKeys = new Set<string>();
      const interpolatedPath = req.path.replaceAll(/:([a-zA-Z0-9_]+)/g, (_m, key: string) => {
        consumedKeys.add(key);
        const raw = paramObj[key];
        const str =
          typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean"
            ? String(raw)
            : "";
        return encodeURIComponent(str);
      });

      const remaining: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(paramObj)) {
        if (!consumedKeys.has(key) && val !== undefined) {
          remaining[key] = val;
        }
      }

      const upperMethod = req.method.toUpperCase();
      const isQueryMethod =
        upperMethod === "GET" || upperMethod === "DELETE" || upperMethod === "HEAD";
      const query: Record<string, string> = {};
      let body: unknown = undefined;
      let rawBodyBytes = 0;

      if (isQueryMethod) {
        for (const [key, val] of Object.entries(remaining)) {
          if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
            query[key] = String(val);
          }
        }
      } else {
        body =
          typeof req.params === "object" && req.params !== null && !Array.isArray(req.params)
            ? remaining
            : req.params;
        rawBodyBytes = Buffer.byteLength(JSON.stringify(body ?? {}), "utf8");
      }

      const response = await input.runtime.dispatch({
        protocol: req.protocol,
        method: req.method,
        path: interpolatedPath,
        headers: { ...input.authHeaders, ...req.headers, ...req.options?.headers },
        query,
        params: {},
        body,
        rawBodyBytes,
        remoteIp: "127.0.0.1",
        signal: req.options?.signal ?? new AbortController().signal,
      });
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return { ok: true, value: response.body };
      }
      return { ok: false, error: parseRpcError(response.statusCode, response.body) };
    },
  };

  // 1. Zero-Node compilation audit
  await runCase("zero-node-client-compilation", async () => {
    await Promise.resolve();
    const compiled = RpcClientCompiler.compile(input.catalog, {
      packageName: `@voloux/${input.catalog.name}-client`,
    });
    const fileCount = Object.keys(compiled.files).length;
    const passed = compiled.zeroNodeAuditPassed && fileCount >= 5;
    return {
      passed,
      ...(passed
        ? {}
        : {
            detail: `zeroNodeAuditPassed=${String(compiled.zeroNodeAuditPassed)}, fileCount=${fileCount}`,
          }),
    };
  });

  // 2. Wire round-trip through live/in-memory Controller pipeline
  const client = createRpcClient(input.catalog, {
    baseUrl: "http://in-memory",
    transport: inProcessTransport,
  });
  let sampleResultValue: unknown = undefined;

  await runCase("wire-serialization-round-trip", async () => {
    const clientRecord: Readonly<Record<string, unknown>> = client;
    const opFn = clientRecord[input.sampleOperation];
    const isRpcOp = (
      fn: unknown,
    ): fn is (
      params: unknown,
    ) => Promise<
      | { readonly ok: true; readonly value: unknown }
      | { readonly ok: false; readonly error: RpcError }
    > => typeof fn === "function" && input.sampleOperation.length > 0;

    if (!isRpcOp(opFn)) {
      return {
        passed: false,
        detail: `Operation "${input.sampleOperation}" not found on generated RPC client.`,
      };
    }

    const result = await opFn(input.sampleParams);
    if (!result.ok) {
      return {
        passed: false,
        detail: `RPC call "${input.sampleOperation}" failed: ${result.error.code} (${result.error.faultClass}, status=${result.error.statusCode}): ${result.error.message}`,
      };
    }
    sampleResultValue = result.value;
    return { passed: true };
  });

  // 3. withThrow() unwrapped success & RpcClientError throwing with preserved faultClass
  await runCase("with-throw-mode", async () => {
    const throwingClient: Readonly<Record<string, unknown>> = client.withThrow();
    const opFn = throwingClient[input.sampleOperation];
    const isThrowingOp = (fn: unknown): fn is (params: unknown) => Promise<unknown> =>
      typeof fn === "function" && input.sampleOperation.length > 0;

    if (!isThrowingOp(opFn)) {
      return {
        passed: false,
        detail: `Operation "${input.sampleOperation}" not found on withThrow() RPC client.`,
      };
    }

    const unwrapped = await opFn(input.sampleParams);
    const matchesResult =
      sampleResultValue === undefined ||
      JSON.stringify(unwrapped) === JSON.stringify(sampleResultValue);
    if (!matchesResult) {
      return {
        passed: false,
        detail: "withThrow() unwrapped payload did not match Result-mode payload.",
      };
    }

    if (input.errorCase !== undefined) {
      const errOpFn = throwingClient[input.errorCase.operation];
      if (!isThrowingOp(errOpFn)) {
        return {
          passed: false,
          detail: `Error-case operation "${input.errorCase.operation}" not found on withThrow() RPC client.`,
        };
      }
      try {
        await errOpFn(input.errorCase.params);
        return {
          passed: false,
          detail: `Expected withThrow().${input.errorCase.operation}() to throw RpcClientError, but it resolved.`,
        };
      } catch (error) {
        if (!(error instanceof RpcClientError)) {
          return {
            passed: false,
            detail: `Expected RpcClientError, caught ${error instanceof Error ? error.name : typeof error}.`,
          };
        }
        const actualCode = String(error.rpcError.code);
        if (
          input.errorCase.expectedCode !== undefined &&
          actualCode !== input.errorCase.expectedCode
        ) {
          return {
            passed: false,
            detail: `Expected error code "${input.errorCase.expectedCode}", received "${actualCode}".`,
          };
        }
        return { passed: true };
      }
    }

    // Verify withThrow() throws RpcClientError and preserves faultClass on non-2xx responses
    const faultClient: Readonly<Record<string, unknown>> = createRpcClient(input.catalog, {
      baseUrl: "http://in-memory",
      transport: {
        send: async () => {
          await Promise.resolve();
          return {
            ok: false,
            error: parseRpcError(403, {
              code: "FORBIDDEN_TEST",
              faultClass: "AuthorizationFault",
              detail: "Access denied by conformance probe.",
              retryable: false,
            }),
          };
        },
      },
    }).withThrow();
    const faultOpFn = faultClient[input.sampleOperation];
    if (!isThrowingOp(faultOpFn)) {
      return {
        passed: false,
        detail: `Operation "${input.sampleOperation}" missing on fault-probe withThrow() client.`,
      };
    }
    try {
      await faultOpFn(input.sampleParams);
      return {
        passed: false,
        detail: "Expected withThrow() to throw RpcClientError on non-2xx response.",
      };
    } catch (error) {
      if (!(error instanceof RpcClientError)) {
        return {
          passed: false,
          detail: `Expected RpcClientError, caught ${error instanceof Error ? error.name : typeof error}.`,
        };
      }
      const actualCode = String(error.rpcError.code);
      const preserved =
        actualCode === "FORBIDDEN_TEST" &&
        error.rpcError.faultClass === "AuthorizationFault" &&
        error.rpcError.statusCode === 403;
      return {
        passed: preserved,
        ...(preserved
          ? {}
          : {
              detail: `Expected FORBIDDEN_TEST/AuthorizationFault/403, received ${actualCode}/${error.rpcError.faultClass}/${error.rpcError.statusCode}.`,
            }),
      };
    }
  });

  return { suite: "rpc-conformance", passed: cases.every((item) => item.passed), cases };
}
