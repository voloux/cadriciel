import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  CborCodec,
  defineContract,
  defineServiceCatalog,
} from "../../../dist/api-contract/index.js";
import { DeterministicClock } from "../../../dist/domain/index.js";
import { AmbientContextStore } from "../../../dist/execution-context/index.js";
import {
  createRpcClient,
  platformRpcTransport,
  RpcClientCompiler,
  RpcClientError,
  WebFetchRpcTransport,
  ZeroNodeBundleAuditor,
} from "../../../dist/rpc-client/index.js";
import { schema } from "../../../dist/schema-engine/index.js";
import { ResiliencePipeline } from "../../../dist/service/index.js";

import type { ExecutionContextFrame } from "../../../dist/execution-context/index.js";

function makeFrame(
  deadlineAtMonotonicMs: number,
  deadlineController: AbortController,
): ExecutionContextFrame {
  return {
    correlationId: "corr-1",
    traceId: "0123456789abcdef0123456789abcdef",
    spanId: "0123456789abcdef",
    tenantId: "tenant-42",
    tenantTier: "pro",
    actor: null,
    deadlineSignal: deadlineController.signal,
    deadlineAtMonotonicMs,
    idempotencyKey: null,
    activeTransaction: null,
    isPublicRoute: false,
    recentWrites: new Map(),
    fencingTokens: new Map(),
  };
}

void describe("RPC Client Runtime, Compiler, and East-West Transport", () => {
  void describe("WebFetchRpcTransport", () => {
    void it("distinguishes caller AbortSignal (RPC_ABORTED, no retry) from per-attempt timeout (RPC_TIMEOUT, retryable)", async () => {
      // 1. Pre-aborted caller signal -> 0 fetch calls, RPC_ABORTED, retryable: false
      const preAborted = new AbortController();
      preAborted.abort();
      let preAbortCalls = 0;
      const preTransport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        fetchImpl: async () => {
          preAbortCalls += 1;
          await Promise.resolve();
          return new Response("{}", { status: 200 });
        },
      });
      const preRes = await preTransport.send({
        protocol: "http",
        method: "GET",
        path: "/items",
        params: {},
        headers: {},
        idempotencyRequired: true,
        options: { signal: preAborted.signal, maxRetries: 3 },
      });
      assert.equal(preRes.ok, false);
      assert.equal(preRes.error.code, "RPC_ABORTED");
      assert.equal(preRes.error.retryable, false);
      assert.equal(preAbortCalls, 0);

      // 2. Mid-flight caller abort -> 1 fetch call, NO retry, RPC_ABORTED
      const midAbort = new AbortController();
      let midCalls = 0;
      const midTransport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        fetchImpl: async (_input, init) => {
          midCalls += 1;
          return new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(new DOMException("Aborted", "AbortError"));
            });
            setTimeout(() => {
              midAbort.abort();
            }, 10);
          });
        },
      });
      const midRes = await midTransport.send({
        protocol: "http",
        method: "GET",
        path: "/items",
        params: {},
        headers: {},
        idempotencyRequired: true,
        options: { signal: midAbort.signal, timeoutMs: 5000, maxRetries: 3 },
      });
      assert.equal(midRes.ok, false);
      assert.equal(midRes.error.code, "RPC_ABORTED");
      assert.equal(midRes.error.retryable, false);
      assert.equal(midCalls, 1);

      // 3. Per-attempt timeout -> RPC_TIMEOUT, retryable: true, retries cleanly
      let timeoutCalls = 0;
      const timeoutTransport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        maxBackoffMs: 10,
        fetchImpl: async (_input, init) => {
          timeoutCalls += 1;
          if (timeoutCalls === 1) {
            return new Promise<Response>((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () => {
                reject(new DOMException("Timeout", "AbortError"));
              });
            });
          }
          await Promise.resolve();
          return Response.json({ recovered: true }, { status: 200 });
        },
      });
      const recoveredRes = await timeoutTransport.send({
        protocol: "http",
        method: "GET",
        path: "/items",
        params: {},
        headers: {},
        idempotencyRequired: false,
        options: { timeoutMs: 25, maxRetries: 2 },
      });
      assert.equal(recoveredRes.ok, true);
      assert.deepEqual(recoveredRes.value, { recovered: true });
      assert.equal(timeoutCalls, 2);

      // Exhausted timeouts return RPC_TIMEOUT with retryable: true
      let alwaysTimeoutCalls = 0;
      const alwaysTimeoutTransport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        maxBackoffMs: 5,
        fetchImpl: async (_input, init) => {
          alwaysTimeoutCalls += 1;
          return new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(new DOMException("Timeout", "AbortError"));
            });
          });
        },
      });
      const exhaustedRes = await alwaysTimeoutTransport.send({
        protocol: "http",
        method: "GET",
        path: "/items",
        params: {},
        headers: {},
        idempotencyRequired: false,
        options: { timeoutMs: 20, maxRetries: 1 },
      });
      assert.equal(exhaustedRes.ok, false);
      assert.equal(exhaustedRes.error.code, "RPC_TIMEOUT");
      assert.equal(exhaustedRes.error.retryable, true);
      assert.equal(alwaysTimeoutCalls, 2);
    });

    void it("decodes responses outside retry catch so HTML 200/403/502 never misclassify as NETWORK_ERROR", async () => {
      // HTML 200 -> RESPONSE_DECODE_ERROR, NOT retried
      let html200Calls = 0;
      const html200Transport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        fetchImpl: async () => {
          html200Calls += 1;
          await Promise.resolve();
          return new Response("<html><body>Login Page</body></html>", {
            status: 200,
            headers: { "content-type": "text/html" },
          });
        },
      });
      const res200 = await html200Transport.send({
        protocol: "http",
        method: "GET",
        path: "/me",
        params: {},
        headers: {},
        idempotencyRequired: true,
        options: { maxRetries: 3 },
      });
      assert.equal(res200.ok, false);
      assert.equal(res200.error.code, "RESPONSE_DECODE_ERROR");
      assert.equal(res200.error.retryable, false);
      assert.equal(html200Calls, 1);

      // HTML 403 -> HTTP_403, AuthorizationFault, NOT retried
      let html403Calls = 0;
      const html403Transport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        fetchImpl: async () => {
          html403Calls += 1;
          await Promise.resolve();
          return new Response("<html>403 Forbidden</html>", {
            status: 403,
            headers: { "content-type": "text/html" },
          });
        },
      });
      const res403 = await html403Transport.send({
        protocol: "http",
        method: "GET",
        path: "/admin",
        params: {},
        headers: {},
        idempotencyRequired: true,
        options: { maxRetries: 3 },
      });
      assert.equal(res403.ok, false);
      assert.equal(res403.error.code, "HTTP_403");
      assert.equal(res403.error.faultClass, "AuthorizationFault");
      assert.equal(res403.error.retryable, false);
      assert.equal(html403Calls, 1);

      // HTML 502/503/504 with maxRetries: 0 -> HTTP_<status> (NOT NETWORK_ERROR), retryable: true
      for (const status of [502, 503, 504] as const) {
        let calls = 0;
        const transport = new WebFetchRpcTransport({
          baseUrl: "https://api.test",
          fetchImpl: async () => {
            calls += 1;
            await Promise.resolve();
            return new Response(`<html>${status} Gateway</html>`, {
              status,
              headers: { "content-type": "text/html" },
            });
          },
        });
        // oxlint-disable-next-line no-await-in-loop
        const res = await transport.send({
          protocol: "http",
          method: "POST",
          path: "/orders",
          params: { item: "x" },
          headers: {},
          idempotencyRequired: false,
          options: { maxRetries: 0 },
        });
        assert.equal(res.ok, false);
        assert.equal(res.error.code, `HTTP_${status}`);
        assert.equal(res.error.statusCode, status);
        assert.equal(res.error.retryable, true);
        assert.equal(calls, 1);
      }
    });

    void it("honors Retry-After header, caps exponential backoff, and cancels backoff sleep on callerSignal", async () => {
      // retryAfterMs: must NOT sleep less than server retryAfterMs
      let calls = 0;
      const retryAfterTransport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        maxBackoffMs: 30_000,
        fetchImpl: async () => {
          calls += 1;
          await Promise.resolve();
          if (calls === 1) {
            return Response.json({ code: "RATE_LIMITED", retryAfterMs: 80 }, { status: 429 });
          }
          return Response.json({ ok: true }, { status: 200 });
        },
      });
      const startedAt = performance.now();
      const res = await retryAfterTransport.send({
        protocol: "http",
        method: "GET",
        path: "/rate",
        params: {},
        headers: {},
        idempotencyRequired: false,
        options: { maxRetries: 1 },
      });
      const elapsedMs = performance.now() - startedAt;
      assert.equal(res.ok, true);
      assert.equal(calls, 2);
      assert.ok(elapsedMs >= 70, `Expected elapsed >= 70ms for retryAfterMs=80, got ${elapsedMs}`);

      // HTTP Retry-After numeric seconds header parsed into RpcError.retryAfterMs & sleep cancelled by callerSignal
      const abortCtrl = new AbortController();
      let sleepAbortCalls = 0;
      const cancellableTransport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        fetchImpl: async () => {
          sleepAbortCalls += 1;
          await Promise.resolve();
          setTimeout(() => {
            abortCtrl.abort();
          }, 20);
          return Response.json({ code: "BUSY" }, { status: 503, headers: { "retry-after": "5" } });
        },
      });
      const abortStart = performance.now();
      const abortedRes = await cancellableTransport.send({
        protocol: "http",
        method: "GET",
        path: "/slow-retry",
        params: {},
        headers: {},
        idempotencyRequired: false,
        options: { signal: abortCtrl.signal, maxRetries: 2 },
      });
      const abortElapsed = performance.now() - abortStart;
      assert.equal(abortedRes.ok, false);
      assert.equal(abortedRes.error.code, "RPC_ABORTED");
      assert.equal(sleepAbortCalls, 1);
      assert.ok(
        abortElapsed < 1000,
        `Expected backoff sleep to cancel immediately, took ${abortElapsed}ms`,
      );
    });

    void it("normalizes method & headers, extracts fieldErrors, validates :param, supports array query & CBOR", async () => {
      // 1. Missing :param returns structured ValidationFault without calling fetch
      let missingParamFetchCalls = 0;
      const missingParamTransport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        fetchImpl: async () => {
          missingParamFetchCalls += 1;
          await Promise.resolve();
          return new Response("{}", { status: 200 });
        },
      });
      const missingRes = await missingParamTransport.send({
        protocol: "http",
        method: "get",
        path: "/v1/orgs/:orgId/users/:userId",
        params: { orgId: "org-1" },
        headers: {},
        idempotencyRequired: false,
      });
      assert.equal(missingRes.ok, false);
      assert.equal(missingRes.error.faultClass, "ValidationFault");
      assert.equal(missingRes.error.code, "MISSING_PATH_PARAM");
      assert.equal(missingRes.error.statusCode, 400);
      assert.equal(missingRes.error.fieldErrors?.length, 1);
      assert.equal(missingRes.error.fieldErrors[0]?.path, "userId");
      assert.equal(missingParamFetchCalls, 0);

      // 2. Method normalization, case-insensitive headers, array query params, fieldErrors extraction
      let capturedUrl = "";
      let capturedMethod = "";
      let capturedHeaders: Record<string, string> = {};
      const headerTransport = new WebFetchRpcTransport({
        baseUrl: "https://api.test/",
        fetchImpl: async (input, init) => {
          if (typeof input === "string") {
            capturedUrl = input;
          } else if (input instanceof URL) {
            capturedUrl = input.href;
          } else {
            capturedUrl = input.url;
          }
          capturedMethod = init?.method ?? "";
          capturedHeaders = Object.fromEntries(new Headers(init?.headers).entries());
          await Promise.resolve();
          return Response.json(
            {
              code: "INVALID_INPUT",
              faultClass: "ValidationFault",
              detail: "Invalid filter values.",
              fieldErrors: [{ path: "tags", code: "TOO_MANY", message: "Too many tags." }],
            },
            { status: 400 },
          );
        },
      });
      const queryRes = await headerTransport.send({
        protocol: "http",
        method: "get",
        path: "/v1/search/:scope",
        params: { scope: "docs", tags: ["alpha", "beta"], limit: 10 },
        headers: { Accept: "application/vnd.test+json", Authorization: "Bearer old" },
        idempotencyRequired: false,
        options: { headers: { authorization: "Bearer fresh" } },
      });
      assert.equal(capturedMethod, "GET");
      assert.equal(capturedUrl, "https://api.test/v1/search/docs?tags=alpha&tags=beta&limit=10");
      assert.equal(capturedHeaders["accept"], "application/vnd.test+json");
      assert.equal(capturedHeaders["authorization"], "Bearer fresh");
      assert.equal("Accept" in capturedHeaders, false);
      assert.equal("Authorization" in capturedHeaders, false);
      assert.equal(queryRes.ok, false);
      assert.equal(queryRes.error.fieldErrors?.[0]?.code, "TOO_MANY");

      // 3. CBOR encoding round-trip
      let cborRequestContentType = "";
      let cborRequestAccept = "";
      let decodedIncomingBody: unknown = undefined;
      const cborTransport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        encoding: "cbor",
        fetchImpl: async (_input, init) => {
          const hdrs = Object.fromEntries(new Headers(init?.headers).entries());
          cborRequestContentType = hdrs["content-type"] ?? "";
          cborRequestAccept = hdrs["accept"] ?? "";
          assert.ok(init?.body instanceof Uint8Array);
          decodedIncomingBody = CborCodec.decode(init.body);
          await Promise.resolve();
          const encodedResp = new Uint8Array(CborCodec.encode({ echoed: decodedIncomingBody }));
          return new Response(encodedResp, {
            status: 200,
            headers: { "content-type": "application/cbor" },
          });
        },
      });
      const cborRes = await cborTransport.send({
        protocol: "http",
        method: "POST",
        path: "/v1/cbor",
        params: { count: 42, labels: ["pqc", "rpc"] },
        headers: {},
        idempotencyRequired: false,
      });
      assert.equal(cborRequestContentType, "application/cbor");
      assert.equal(cborRequestAccept, "application/cbor");
      assert.deepEqual(decodedIncomingBody, { count: 42, labels: ["pqc", "rpc"] });
      assert.equal(cborRes.ok, true);
      assert.deepEqual(cborRes.value, { echoed: { count: 42, labels: ["pqc", "rpc"] } });
    });

    void it("streams SSE incrementally via getReader(), handles CRLF/LF, multiline data, metadata, errors, and reader cancel", async () => {
      // 1. Non-OK stream throws RpcClientError
      const errStreamTransport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        fetchImpl: async () => {
          await Promise.resolve();
          return Response.json({ code: "UNAUTHORIZED", message: "Bad token" }, { status: 401 });
        },
      });
      await assert.rejects(
        async () => {
          const stream = errStreamTransport.stream({
            protocol: "sse",
            path: "/events",
            params: {},
            headers: {},
          });
          const iter = stream[Symbol.asyncIterator]();
          await iter.next();
        },
        (error: unknown) =>
          error instanceof RpcClientError &&
          error.rpcError.code === "UNAUTHORIZED" &&
          error.rpcError.statusCode === 401,
      );

      // 2. Incremental streaming (with chunked UTF-8, CRLF & LF, multiline data:, id/event/retry, and reader cancel on break)
      const encoder = new TextEncoder();
      let readerCancelled = false;
      let observedStreamHeaders: Record<string, string> = {};
      const sseTransport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        fetchImpl: async (_input, init) => {
          observedStreamHeaders = Object.fromEntries(new Headers(init?.headers).entries());
          const stream = new ReadableStream<Uint8Array>({
            start(controller) {
              // Chunk 1: comment keepalive + CRLF frame with id/event/retry + multi-line JSON data split across chunk
              controller.enqueue(
                encoder.encode(
                  ': keepalive\r\n\r\nid: evt-1\r\nevent: status\r\nretry: 1500\r\ndata: {"msg":\r',
                ),
              );
              // Chunk 2: remaining LF of CRLF + second data line + CRLFCRLF + LF frame + third event that should be cancelled
              controller.enqueue(
                encoder.encode(
                  '\ndata: "hello 🚀"}\r\n\r\nid: evt-2\nevent: tick\ndata: {"seq":2}\n\ndata: {"seq":3}\n\n',
                ),
              );
            },
            cancel() {
              readerCancelled = true;
            },
          });
          const resp = new Response(stream, {
            status: 200,
            headers: { "content-type": "text/event-stream" },
          });
          // Ensure response.text() is NEVER called
          Object.defineProperty(resp, "text", {
            value: () => {
              throw new Error("stream() must never call response.text()");
            },
          });
          await Promise.resolve();
          return resp;
        },
      });

      const metas: Array<{
        readonly id?: string;
        readonly event?: string;
        readonly retryMs?: number;
      }> = [];
      const events: unknown[] = [];
      const iterable = sseTransport.stream({
        protocol: "sse",
        path: "/v1/stream/:channel",
        params: { channel: "alerts" },
        headers: { Authorization: "Bearer tok" },
        options: {
          headers: { "X-Custom": "yes" },
          onSseEvent: (meta) => {
            metas.push(meta);
          },
        },
      });
      const iterator = iterable[Symbol.asyncIterator]();
      const first = await iterator.next();
      assert.equal(first.done, false);
      events.push(first.value);
      const second = await iterator.next();
      assert.equal(second.done, false);
      events.push(second.value);
      // Early break via iterator.return() must cancel the underlying reader in finally
      await iterator.return?.();

      assert.equal(observedStreamHeaders["authorization"], "Bearer tok");
      assert.equal(observedStreamHeaders["x-custom"], "yes");
      assert.equal(observedStreamHeaders["accept"], "text/event-stream");
      assert.deepEqual(events, [{ msg: "hello 🚀" }, { seq: 2 }]);
      assert.deepEqual(metas, [
        { id: "evt-1", event: "status", retryMs: 1500 },
        { id: "evt-2", event: "tick" },
      ]);
      assert.equal(readerCancelled, true);

      // 3. Stream timeoutMs triggers RPC_TIMEOUT and cancels reader
      let stalledCancelled = false;
      const stalledTransport = new WebFetchRpcTransport({
        baseUrl: "https://api.test",
        fetchImpl: async () => {
          const stream = new ReadableStream<Uint8Array>({
            cancel() {
              stalledCancelled = true;
            },
          });
          await Promise.resolve();
          return new Response(stream, { status: 200 });
        },
      });
      await assert.rejects(
        async () => {
          const stream = stalledTransport.stream({
            protocol: "sse",
            path: "/v1/stalled",
            params: {},
            headers: {},
            options: { timeoutMs: 30 },
          });
          const iter = stream[Symbol.asyncIterator]();
          await iter.next();
        },
        (error: unknown) =>
          error instanceof RpcClientError && error.rpcError.code === "RPC_TIMEOUT",
      );
      assert.equal(stalledCancelled, true);
    });
  });

  void describe("createRpcClient", () => {
    void it("honors config.errorMode, guards reserved ops, catches auth() errors, and runs interceptors", async () => {
      const pingContract = defineContract({
        protocol: "http",
        method: "POST",
        path: "/v1/ping",
        auth: { required: false, public: true, auditJustification: "test" },
        input: schema.object({ msg: schema.string() }),
        output: schema.object({ reply: schema.string() }),
        errors: ["BadPing"] as const,
      });

      // Reserved op guard
      const reservedCatalog = defineServiceCatalog("bad", {
        version: "1.0.0",
        operations: { withThrow: pingContract },
      });
      assert.throws(() => {
        createRpcClient(reservedCatalog, { baseUrl: "https://api.test" });
      }, /reserved operation name "withThrow"/);

      const catalog = defineServiceCatalog("demo", {
        version: "1.0.0",
        operations: { ping: pingContract },
      });

      // config.errorMode: "throw" returns value on ok and throws RpcClientError on failure
      const throwingClient = createRpcClient(catalog, {
        baseUrl: "https://api.test",
        errorMode: "throw",
        fetchImpl: async (_input, init) => {
          const rawBody = typeof init?.body === "string" ? init.body : "{}";
          const parsed: unknown = JSON.parse(rawBody);
          const msg =
            typeof parsed === "object" &&
            parsed !== null &&
            "msg" in parsed &&
            typeof parsed.msg === "string"
              ? parsed.msg
              : "";
          await Promise.resolve();
          if (msg === "fail") {
            return Response.json({ code: "BadPing", message: "nope" }, { status: 422 });
          }
          return Response.json({ reply: `echo:${msg}` }, { status: 200 });
        },
      });
      const okVal = await throwingClient.ping({ msg: "hi" });
      assert.deepEqual(okVal, { reply: "echo:hi" });
      await assert.rejects(
        async () => throwingClient.ping({ msg: "fail" }),
        (error: unknown) => error instanceof RpcClientError && error.rpcError.code === "BadPing",
      );

      // Throwing config.auth() in "result" mode returns err(AUTH_PROVIDER_ERROR) instead of rejecting
      const authFailClient = createRpcClient(catalog, {
        baseUrl: "https://api.test",
        auth: async () => {
          await Promise.resolve();
          throw new Error("token vault unreachable");
        },
        fetchImpl: async () => {
          await Promise.resolve();
          throw new Error("fetch should not be called when auth fails");
        },
      });
      const authRes = await authFailClient.ping({ msg: "hi" });
      assert.equal(authRes.ok, false);
      assert.equal(authRes.error.code, "AUTH_PROVIDER_ERROR");
      assert.equal(authRes.error.statusCode, 401);
      assert.equal(authRes.error.retryable, false);
      assert.equal(authRes.error.message.includes("token vault unreachable"), true);

      // onBeforeRequest & onAfterResponse interceptors (including void side-effect observer)
      const traceLog: string[] = [];
      let seenCustomHeader = "";
      let observedDuration = -1;
      const interceptedClient = createRpcClient(catalog, {
        baseUrl: "https://api.test",
        fetchImpl: async (_input, init) => {
          const hdrs = Object.fromEntries(new Headers(init?.headers).entries());
          seenCustomHeader = hdrs["x-intercepted"] ?? "";
          await Promise.resolve();
          return Response.json({ reply: "ok" }, { status: 200 });
        },
        onBeforeRequest: (ctx) => {
          traceLog.push(`before:${ctx.operation}`);
          return { headers: { ...ctx.headers, "X-Intercepted": "true" } };
        },
        onAfterResponse: (ctx) => {
          traceLog.push(`after:${ctx.operation}`);
          observedDuration = ctx.durationMs;
          return undefined;
        },
      });
      const interceptedRes = await interceptedClient.ping({ msg: "hello" });
      assert.equal(interceptedRes.ok, true);
      assert.equal(seenCustomHeader, "true");
      assert.deepEqual(traceLog, ["before:ping", "after:ping"]);
      assert.ok(observedDuration >= 0);
    });
  });

  void describe("RpcClientCompiler", () => {
    void it("sanitizes hyphenated/special names, aligns client & testing, detects DTO collisions, and exposes zeroNodeViolations", () => {
      const SharedDto = schema.named("billing-item", {
        "item-id": schema.string(),
        "unit-price": schema.int(),
      });

      const getOp = defineContract({
        protocol: "http",
        method: "GET",
        path: "/v1/items/:id",
        auth: { required: false, public: true, auditJustification: "test" },
        input: schema.object({ id: schema.string(), "include-meta": schema.boolean().optional() }),
        output: schema.object({ item: SharedDto.nullable() }),
        errors: ["NotFound"] as const,
      });

      const streamOp = defineContract({
        protocol: "sse",
        path: "/v1/items/:id/events",
        auth: { required: false, public: true, auditJustification: "test" },
        input: schema.object({ id: schema.string() }),
        output: schema.object({ item: SharedDto.optional() }),
        errors: [] as const,
      });

      const catalog = defineServiceCatalog("user-billing", {
        version: "2.0.0",
        operations: { "get-item": getOp, "watch-item": streamOp },
      });

      const compiled = RpcClientCompiler.compile(catalog, {
        packageName: "@acme/user-billing-client",
      });
      assert.equal(compiled.zeroNodeAuditPassed, true);
      assert.deepEqual(compiled.zeroNodeViolations, []);
      assert.equal(ZeroNodeBundleAuditor.audit(compiled.files).passed, true);
      assert.deepEqual(compiled.exportedDtoNames, ["BillingItem"]);

      const typesTs = compiled.files["src/types.ts"] ?? "";
      const clientTs = compiled.files["src/client.ts"] ?? "";
      const validatorsTs = compiled.files["src/validators.ts"] ?? "";
      const indexTs = compiled.files["src/index.ts"] ?? "";

      assert.equal(typesTs.includes("export interface BillingItem {"), true);
      assert.equal(typesTs.includes('readonly "item-id": string;'), true);
      assert.equal(typesTs.includes('readonly "include-meta"?: boolean;'), true);
      assert.equal(typesTs.includes("readonly item: BillingItem | null;"), true);
      assert.equal(validatorsTs.includes("export const getItemInputSchema ="), true);
      assert.equal(validatorsTs.includes("export const watchItemInputSchema ="), true);
      assert.equal(clientTs.includes("export const userBillingOperations ="), true);
      assert.equal(clientTs.includes('readonly "get-item":'), true);
      assert.equal(clientTs.includes('readonly "watch-item":'), true);
      assert.equal(clientTs.includes("readonly withThrow:"), true);
      assert.equal(clientTs.includes("readonly withResult:"), true);
      assert.equal(clientTs.includes('buildMode(config.errorMode ?? "result")'), true);
      assert.equal(clientTs.includes("STREAM_UNSUPPORTED"), true);
      assert.equal(clientTs.includes("const headerResult = await resolveHeaders();"), true);
      assert.equal(
        indexTs.includes(
          'export { createUserBillingClient, userBillingOperations } from "./client.js";',
        ),
        true,
      );

      // Conflicting distinct DTO definitions with same schema.named() throw by default
      const dtoV1 = schema.named("DuplicateDto", { id: schema.string() });
      const dtoV2 = schema.named("DuplicateDto", { id: schema.int() });
      const conflictingCatalog = defineServiceCatalog("conflict", {
        version: "1.0.0",
        operations: {
          opA: defineContract({
            protocol: "http",
            method: "GET",
            path: "/a",
            auth: { required: false, public: true, auditJustification: "test" },
            input: schema.object({}),
            output: dtoV1,
            errors: [] as const,
          }),
          opB: defineContract({
            protocol: "http",
            method: "GET",
            path: "/b",
            auth: { required: false, public: true, auditJustification: "test" },
            input: schema.object({}),
            output: dtoV2,
            errors: [] as const,
          }),
        },
      });
      assert.throws(() => {
        RpcClientCompiler.compile(conflictingCatalog, { packageName: "@acme/conflict-client" });
      }, /Conflicting DTO definitions detected for schema\.named\("DuplicateDto"\)/);

      // strictDtoCollisions: false allows compiling without throwing
      const lenient = RpcClientCompiler.compile(conflictingCatalog, {
        packageName: "@acme/conflict-client",
        strictDtoCollisions: false,
      });
      assert.equal(lenient.zeroNodeAuditPassed, true);
    });
  });

  void describe("platformRpcTransport", () => {
    void it("fails fast on expired deadline, composes signals, avoids retry storms, preserves statusCode/fieldErrors, checks auth case-insensitively, and gives stream() parity", async () => {
      const clock = new DeterministicClock(1_700_000_000_000, 10_000);
      const ambient = new AmbientContextStore();

      // 1. Fail fast on expired deadline (both send and stream) without calling fetch or workloadTokenProvider
      let expiredFetchCalls = 0;
      let expiredTokenCalls = 0;
      const expiredTransport = platformRpcTransport({
        baseUrl: "https://internal.test",
        ambientContext: ambient,
        clock,
        workloadTokenProvider: () => {
          expiredTokenCalls += 1;
          return "wl-tok";
        },
        fetchImpl: async () => {
          expiredFetchCalls += 1;
          await Promise.resolve();
          return new Response("{}", { status: 200 });
        },
      });
      const expiredDeadlineRes = await ambient.run(
        makeFrame(9999, new AbortController()),
        async () =>
          expiredTransport.send({
            protocol: "http",
            method: "GET",
            path: "/v1/x",
            params: {},
            headers: {},
            idempotencyRequired: false,
          }),
      );
      assert.equal(expiredDeadlineRes.ok, false);
      assert.equal(expiredDeadlineRes.error.code, "DEADLINE_EXCEEDED");
      assert.equal(expiredDeadlineRes.error.statusCode, 504);
      assert.equal(expiredDeadlineRes.error.retryable, false);
      assert.equal(expiredFetchCalls, 0);
      assert.equal(expiredTokenCalls, 0);

      await assert.rejects(
        async () => {
          const streamFn = expiredTransport.stream;
          assert.ok(streamFn !== undefined);
          const stream = ambient.run(makeFrame(9999, new AbortController()), () =>
            streamFn({ protocol: "sse", path: "/v1/events", params: {}, headers: {} }),
          );
          const iter = stream[Symbol.asyncIterator]();
          await iter.next();
        },
        (error: unknown) =>
          error instanceof RpcClientError && error.rpcError.code === "DEADLINE_EXCEEDED",
      );

      // 2. ResiliencePipeline: inner maxRetries: 0 eliminates retry storm AND preserves original statusCode + fieldErrors
      const resilience = new ResiliencePipeline({ clock, ambientContext: ambient });
      let resilienceFetchCalls = 0;
      const resilientTransport = platformRpcTransport({
        baseUrl: "https://internal.test",
        ambientContext: ambient,
        clock,
        resilience,
        fetchImpl: async () => {
          resilienceFetchCalls += 1;
          await Promise.resolve();
          return Response.json(
            {
              code: "BAD_PAYLOAD",
              faultClass: "ValidationFault",
              detail: "Email invalid",
              fieldErrors: [{ path: "email", code: "INVALID_EMAIL", message: "Bad email" }],
            },
            { status: 400 },
          );
        },
      });
      const validationRes = await ambient.run(makeFrame(15_000, new AbortController()), async () =>
        resilientTransport.send({
          protocol: "http",
          method: "GET",
          path: "/v1/check",
          params: {},
          headers: {},
          idempotencyRequired: true,
        }),
      );
      assert.equal(validationRes.ok, false);
      assert.equal(validationRes.error.statusCode, 400);
      assert.equal(validationRes.error.fieldErrors?.[0]?.path, "email");
      assert.equal(resilienceFetchCalls, 1);

      // Transient 503 with resilience maxRetries: 1 -> exactly 2 calls (NOT 2 * 3 = 6!)
      let transientCalls = 0;
      const retryCountTransport = platformRpcTransport({
        baseUrl: "https://internal.test",
        ambientContext: ambient,
        clock,
        resilience,
        fetchImpl: async () => {
          transientCalls += 1;
          await Promise.resolve();
          return Response.json({ code: "UPSTREAM_503" }, { status: 503 });
        },
      });
      const retryRes = await ambient.run(makeFrame(15_000, new AbortController()), async () =>
        retryCountTransport.send({
          protocol: "http",
          method: "GET",
          path: "/v1/flaky",
          params: {},
          headers: {},
          idempotencyRequired: true,
          options: { maxRetries: 1 },
        }),
      );
      assert.equal(retryRes.ok, false);
      assert.equal(retryRes.error.statusCode, 503);
      assert.equal(transientCalls, 2);

      // 3. Signal composition: aborting ambient deadline cancels call even when caller also passed a non-aborted signal
      const callerCtrl = new AbortController();
      const deadlineCtrl = new AbortController();
      const composedTransport = platformRpcTransport({
        baseUrl: "https://internal.test",
        ambientContext: ambient,
        clock,
        fetchImpl: async (_input, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(new DOMException("Aborted", "AbortError"));
            });
            setTimeout(() => {
              deadlineCtrl.abort();
            }, 15);
          }),
      });
      const composedRes = await ambient.run(makeFrame(15_000, deadlineCtrl), async () =>
        composedTransport.send({
          protocol: "http",
          method: "GET",
          path: "/v1/slow",
          params: {},
          headers: {},
          idempotencyRequired: false,
          options: { signal: callerCtrl.signal, maxRetries: 0 },
        }),
      );
      assert.equal(composedRes.ok, false);
      assert.equal(composedRes.error.code, "RPC_ABORTED");

      // 4. Case-insensitive Authorization header check + stream() full parity
      let tokenProviderCalls = 0;
      let observedAuth = "";
      const authTransport = platformRpcTransport({
        baseUrl: "https://internal.test",
        ambientContext: ambient,
        clock,
        workloadTokenProvider: () => {
          tokenProviderCalls += 1;
          return "workload-jwt";
        },
        fetchImpl: async (_input, init) => {
          const hdrs = Object.fromEntries(new Headers(init?.headers).entries());
          observedAuth = hdrs["authorization"] ?? "";
          await Promise.resolve();
          return Response.json({ ok: true }, { status: 200 });
        },
      });
      await authTransport.send({
        protocol: "http",
        method: "GET",
        path: "/v1/auth-check",
        params: {},
        headers: { Authorization: "Bearer caller-jwt" },
        idempotencyRequired: false,
      });
      assert.equal(tokenProviderCalls, 0);
      assert.equal(observedAuth, "Bearer caller-jwt");

      // stream() propagates workloadTokenProvider, trace/tenant headers, and deadline signal
      let streamHeaders: Record<string, string> = {};
      const encoder = new TextEncoder();
      const parityStreamTransport = platformRpcTransport({
        baseUrl: "https://internal.test",
        ambientContext: ambient,
        clock,
        workloadTokenProvider: async () => {
          await Promise.resolve();
          return "stream-workload-jwt";
        },
        fetchImpl: async (_input, init) => {
          streamHeaders = Object.fromEntries(new Headers(init?.headers).entries());
          const stream = new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(encoder.encode('data: {"ok":true}\n\n'));
              controller.close();
            },
          });
          await Promise.resolve();
          return new Response(stream, { status: 200 });
        },
      });
      const parityStreamFn = parityStreamTransport.stream;
      assert.ok(parityStreamFn !== undefined);
      const parityStream = ambient.run(makeFrame(15_000, new AbortController()), () =>
        parityStreamFn({
          protocol: "sse",
          path: "/v1/stream",
          params: {},
          headers: {},
          options: { headers: { "X-Req": "1" } },
        }),
      );
      const streamIter = parityStream[Symbol.asyncIterator]();
      const streamEvt = await streamIter.next();
      assert.equal(streamEvt.done, false);
      assert.deepEqual(streamEvt.value, { ok: true });
      const streamEnd = await streamIter.next();
      assert.equal(streamEnd.done, true);
      assert.equal(streamHeaders["authorization"], "Bearer stream-workload-jwt");
      assert.equal(streamHeaders["x-tenant-id"], "tenant-42");
      assert.equal(streamHeaders["x-req"], "1");
      assert.equal(typeof streamHeaders["traceparent"], "string");
    });
  });
});
