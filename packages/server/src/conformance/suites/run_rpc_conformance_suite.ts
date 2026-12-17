import { createRpcClient, RpcClientCompiler } from "../../rpc-client/index.js";

import type { ServiceCatalogDef } from "../../api-contract/index.js";
import type { PlatformRuntime } from "../../bootstrap/index.js";
import type { RpcTransport } from "../../rpc-client/index.js";
import type { ConformanceCaseResult } from "../types/conformance_case_result.js";
import type { ConformanceSuiteResult } from "../types/conformance_suite_result.js";

export async function runRpcConformanceSuite(input: {
  readonly catalog: ServiceCatalogDef;
  readonly runtime: PlatformRuntime;
  readonly sampleOperation: string;
  readonly sampleParams: unknown;
  readonly authHeaders?: Readonly<Record<string, string>>;
}): Promise<ConformanceSuiteResult> {
  const cases: ConformanceCaseResult[] = [];

  // 1. Zero-Node compilation audit
  const compiled = RpcClientCompiler.compile(input.catalog, {
    packageName: `@voloux/${input.catalog.name}-client`,
  });
  cases.push({
    name: "zero-node-client-compilation",
    passed: compiled.zeroNodeAuditPassed && Object.keys(compiled.files).length >= 5,
  });

  // 2. Wire round-trip through live/in-memory Controller pipeline
  const inProcessTransport: RpcTransport = {
    send: async (req) => {
      const response = await input.runtime.dispatch({
        protocol: req.protocol,
        method: req.method,
        path: req.path.replaceAll(/:([a-zA-Z0-9_]+)/g, (_m, key: string) => {
          const obj: Record<string, unknown> =
            typeof req.params === "object" && req.params !== null ? { ...req.params } : {};
          const raw = obj[key];
          return typeof raw === "string" || typeof raw === "number" ? String(raw) : "";
        }),
        headers: { ...input.authHeaders, ...req.headers },
        query: {},
        params: {},
        body: req.params,
        rawBodyBytes: Buffer.byteLength(JSON.stringify(req.params ?? {}), "utf8"),
        remoteIp: "127.0.0.1",
        signal: req.options?.signal ?? new AbortController().signal,
      });
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return { ok: true, value: response.body };
      }
      return {
        ok: false,
        error: {
          code:
            typeof response.body === "object" &&
            response.body !== null &&
            "code" in response.body &&
            typeof response.body.code === "string"
              ? response.body.code
              : `HTTP_${response.statusCode}`,
          faultClass: "DomainConflict",
          message: "RPC error",
          statusCode: response.statusCode,
          retryable: false,
        },
      };
    },
  };

  const client = createRpcClient(input.catalog, {
    baseUrl: "http://in-memory",
    transport: inProcessTransport,
  });
  const clientRecord: Readonly<Record<string, unknown>> = client;
  const opFn = clientRecord[input.sampleOperation];
  const isRpcOp = (fn: unknown): fn is (params: unknown) => Promise<{ readonly ok: boolean }> =>
    typeof fn === "function" && input.sampleOperation.length > 0;
  let roundTripOk = false;
  if (isRpcOp(opFn)) {
    const result = await opFn(input.sampleParams);
    roundTripOk = result.ok;
  }
  cases.push({ name: "wire-serialization-round-trip", passed: roundTripOk });

  return { suite: "rpc-conformance", passed: cases.every((item) => item.passed), cases };
}
