import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CborCodec, defineContract } from "../../../dist/api-contract/index.js";
import {
  AuthVerifier,
  AuthzEvaluator,
  ControllerExecutionPipeline,
  defineController,
  IdempotencyCoordinator,
  ProtocolErrorMapper,
  RateLimiter,
} from "../../../dist/controller/index.js";
import { InMemoryPqcCryptoAdapter, PqcTokenCodec } from "../../../dist/crypto/index.js";
import { InMemoryCacheAdapter } from "../../../dist/database-cache/index.js";
import { DeterministicClock, DeterministicIdGenerator } from "../../../dist/domain/index.js";
import { AmbientContextStore } from "../../../dist/execution-context/index.js";
import {
  AuditLedger,
  BoundaryInstrumentor,
  InMemoryTelemetryAdapter,
} from "../../../dist/observability/index.js";
import {
  authorizationFault,
  createPlatformFault,
  err,
  internalFault,
  ok,
  transientFault,
  validationFault,
} from "../../../dist/result-pipeline/index.js";
import { schema } from "../../../dist/schema-engine/index.js";

import type { ContractAuthPolicy } from "../../../dist/api-contract/index.js";
import type {
  AuthenticatedActor,
  KeyValueCachePort,
  TransportRequest,
  TransportResponse,
} from "../../../dist/ports/index.js";

function makeRequest(overrides: Partial<TransportRequest> = {}): TransportRequest {
  return {
    protocol: "http",
    method: "POST",
    path: "/v1/orders",
    headers: {},
    query: {},
    params: {},
    body: undefined,
    rawBodyBytes: 0,
    remoteIp: "203.0.113.10",
    signal: new AbortController().signal,
    ...overrides,
  };
}

function makeActor(overrides: Partial<AuthenticatedActor> = {}): AuthenticatedActor {
  return {
    subjectId: "user-1",
    scopes: ["orders:read", "orders:write"],
    roles: ["editor"],
    authMethod: "api-key",
    attributes: {},
    ...overrides,
  };
}

function makeFailingCache(mode: "err" | "throw"): KeyValueCachePort {
  const base = new InMemoryCacheAdapter();
  return {
    name: "failing-cache",
    capabilities: base.capabilities,
    ping: async () => {
      await Promise.resolve();
      return ok(undefined);
    },
    get: async () => {
      await Promise.resolve();
      if (mode === "throw") {
        throw new Error("redis socket reset");
      }
      return err(transientFault("CACHE_UNAVAILABLE", "Cache store unreachable.", 500));
    },
    set: async () => {
      await Promise.resolve();
      if (mode === "throw") {
        throw new Error("redis socket reset");
      }
      return err(transientFault("CACHE_UNAVAILABLE", "Cache store unreachable.", 500));
    },
    delete: async () => {
      await Promise.resolve();
      return ok(false);
    },
    deleteByTag: async () => {
      await Promise.resolve();
      return ok(0);
    },
    deleteByPattern: async () => {
      await Promise.resolve();
      return ok(0);
    },
    increment: async () => {
      await Promise.resolve();
      if (mode === "throw") {
        throw new Error("redis socket reset");
      }
      return err(transientFault("CACHE_UNAVAILABLE", "Cache store unreachable.", 500));
    },
    dispose: async () => {
      await Promise.resolve();
    },
  };
}

function makePipeline(
  options: {
    readonly clock?: DeterministicClock;
    readonly apiKeys?: Readonly<
      Record<string, { readonly actor: AuthenticatedActor; readonly tenantId: string }>
    >;
  } = {},
): ControllerExecutionPipeline {
  const clock = options.clock ?? new DeterministicClock(1_700_000_000_000);
  const ids = new DeterministicIdGenerator();
  const ambientContext = new AmbientContextStore();
  const telemetry = new InMemoryTelemetryAdapter();
  const instrumentor = new BoundaryInstrumentor({ telemetry, ambientContext, clock });
  const audit = new AuditLedger({ clock, ids, ambientContext });
  const cache = new InMemoryCacheAdapter(clock);

  return new ControllerExecutionPipeline({
    ambientContext,
    clock,
    ids,
    telemetry,
    instrumentor,
    audit,
    cache,
    lockPort: cache,
    ...(options.apiKeys === undefined ? {} : { authOptions: { apiKeys: options.apiKeys } }),
  });
}

void describe("Layer 2 — Controller Pipeline", () => {
  void describe("AuthVerifier", () => {
    void it("fails closed on missing policy and blank public auditJustification", async () => {
      const verifier = new AuthVerifier({ clock: new DeterministicClock() });

      const missing = await verifier.verify(undefined, makeRequest());
      assert.equal(missing.ok, false);
      assert.equal(missing.error.code, "AUTH_POLICY_MISSING");

      const blankPolicy: ContractAuthPolicy = {
        required: false,
        public: true,
        auditJustification: "   ",
      };
      const blank = await verifier.verify(blankPolicy, makeRequest());
      assert.equal(blank.ok, false);
      assert.equal(blank.error.code, "INVALID_PUBLIC_EXEMPTION");
    });

    void it("rejects prototype-property API keys (constructor, toString) and enforces policy.methods", async () => {
      const actor = makeActor({ authMethod: "api-key" });
      const verifier = new AuthVerifier({
        clock: new DeterministicClock(),
        authOptions: { apiKeys: { "secret-key-123": { actor, tenantId: "t-1" } } },
      });

      const protoResults = await Promise.all(
        ["constructor", "toString", "__proto__"].map(async (protoKey) =>
          verifier.verify(
            { required: true, methods: ["api-key"] },
            makeRequest({ headers: { "x-api-key": protoKey } }),
          ),
        ),
      );
      for (const res of protoResults) {
        assert.equal(res.ok, false);
        assert.equal(res.error.code, "INVALID_API_KEY");
      }

      const disallowed = await verifier.verify(
        { required: true, methods: ["mtls"] },
        makeRequest({ headers: { "x-api-key": "secret-key-123" } }),
      );
      assert.equal(disallowed.ok, false);
      assert.equal(disallowed.error.code, "AUTH_METHOD_NOT_ALLOWED");
    });

    void it("handles mixed-case headers and rejects empty Bearer tokens", async () => {
      const apiActor = makeActor({ subjectId: "api-user", authMethod: "api-key" });
      const oidcActor = makeActor({ subjectId: "oidc-user", authMethod: "oidc" });
      const verifier = new AuthVerifier({
        clock: new DeterministicClock(),
        authOptions: {
          apiKeys: { "k-mixed": { actor: apiActor, tenantId: "t-mixed" } },
          oidcVerifier: async (token) => {
            await Promise.resolve();
            return token === "valid-oidc" ? { actor: oidcActor, tenantId: "t-oidc" } : null;
          },
        },
      });

      const apiRes = await verifier.verify(
        { required: true, methods: ["api-key"] },
        makeRequest({ headers: { "X-Api-Key": "k-mixed" } }),
      );
      assert.equal(apiRes.ok, true);
      assert.equal(apiRes.value.actor?.subjectId, "api-user");

      const oidcRes = await verifier.verify(
        { required: true, methods: ["oidc"] },
        makeRequest({ headers: { Authorization: "BeArEr valid-oidc" } }),
      );
      assert.equal(oidcRes.ok, true);
      assert.equal(oidcRes.value.actor?.subjectId, "oidc-user");

      const emptyBearer = await verifier.verify(
        { required: true, methods: ["oidc"] },
        makeRequest({ headers: { Authorization: "Bearer   " } }),
      );
      assert.equal(emptyBearer.ok, false);
      assert.equal(emptyBearer.error.code, "INVALID_BEARER_TOKEN");
    });

    void it("preserves transient tokenCodec faults without falling back to oidcVerifier and contains thrown verifiers", async () => {
      const clock = new DeterministicClock();
      const tokenCodec = new PqcTokenCodec({
        crypto: new InMemoryPqcCryptoAdapter(),
        cache: makeFailingCache("err"),
        clock,
      });

      let oidcCalled = false;
      const verifier = new AuthVerifier({
        clock,
        tokenCodec,
        authOptions: {
          oidcVerifier: async () => {
            await Promise.resolve();
            oidcCalled = true;
            return { actor: makeActor({ authMethod: "oidc" }), tenantId: "t-1" };
          },
        },
      });

      const transientRes = await verifier.verify(
        { required: true, methods: ["opaque-token", "oidc"] },
        makeRequest({ headers: { authorization: "Bearer vopq_transient_test_token" } }),
      );
      assert.equal(transientRes.ok, false);
      assert.equal(transientRes.error.faultClass, "TransientInfrastructureFault");
      assert.equal(oidcCalled, false);

      const throwingVerifier = new AuthVerifier({
        clock,
        authOptions: {
          oidcVerifier: async () => {
            await Promise.resolve();
            throw new Error("jwks decode boom");
          },
          mtlsResolver: async () => {
            await Promise.resolve();
            throw new Error("cert parser boom");
          },
        },
      });

      const oidcThrow = await throwingVerifier.verify(
        { required: true, methods: ["oidc"] },
        makeRequest({ headers: { authorization: "Bearer some.jwt.token" } }),
      );
      assert.equal(oidcThrow.ok, false);
      assert.equal(oidcThrow.error.code, "INVALID_BEARER_TOKEN");

      const mtlsThrow = await throwingVerifier.verify(
        { required: true, methods: ["mtls"] },
        makeRequest({ clientCertSubject: "CN=svc.internal" }),
      );
      assert.equal(mtlsThrow.ok, false);
      assert.equal(mtlsThrow.error.code, "INVALID_CLIENT_CERT");
    });
  });

  void describe("AuthzEvaluator", () => {
    void it("rejects null/undefined actor, enforces scope AND vs role OR, and hides details when exposeAuthzDetails is false", async () => {
      const policy: ContractAuthPolicy = {
        required: true,
        scopes: ["orders:read", "orders:write"],
        roles: ["admin", "editor"],
      };

      const noActor = await AuthzEvaluator.evaluate({ policy, actor: null, tenantId: "t-1" });
      assert.equal(noActor.ok, false);
      assert.equal(noActor.error.code, "UNAUTHENTICATED");

      const undefActor = await AuthzEvaluator.evaluate({
        policy,
        actor: undefined,
        tenantId: "t-1",
      });
      assert.equal(undefActor.ok, false);
      assert.equal(undefActor.error.code, "UNAUTHENTICATED");

      // Missing one of two scopes (AND semantics) + exposeAuthzDetails: false
      const missingScope = await AuthzEvaluator.evaluate({
        policy,
        actor: makeActor({ scopes: ["orders:read"], roles: ["editor"] }),
        tenantId: "t-1",
        exposeAuthzDetails: false,
      });
      assert.equal(missingScope.ok, false);
      assert.equal(missingScope.error.code, "INSUFFICIENT_SCOPE");
      assert.equal(missingScope.error.message.includes("orders:write"), false);

      // Having only one of two roles succeeds (OR semantics)
      const oneRoleOk = await AuthzEvaluator.evaluate({
        policy,
        actor: makeActor({ scopes: ["orders:read", "orders:write"], roles: ["editor"] }),
        tenantId: "t-1",
      });
      assert.equal(oneRoleOk.ok, true);

      // Missing all roles fails + exposeAuthzDetails: false hides role list
      const missingRole = await AuthzEvaluator.evaluate({
        policy,
        actor: makeActor({ scopes: ["orders:read", "orders:write"], roles: ["viewer"] }),
        tenantId: "t-1",
        exposeAuthzDetails: false,
      });
      assert.equal(missingRole.ok, false);
      assert.equal(missingRole.error.code, "INSUFFICIENT_ROLE");
      assert.equal(missingRole.error.message.includes("admin"), false);
    });

    void it("supports async customAuthorize and contains thrown exceptions as FORBIDDEN", async () => {
      const policy: ContractAuthPolicy = { required: true };
      const actor = makeActor();

      const denied = await AuthzEvaluator.evaluate({
        policy,
        actor,
        tenantId: "t-1",
        customAuthorize: async () => {
          await Promise.resolve();
          return false;
        },
      });
      assert.equal(denied.ok, false);
      assert.equal(denied.error.code, "FORBIDDEN");

      const threw = await AuthzEvaluator.evaluate({
        policy,
        actor,
        tenantId: "t-1",
        customAuthorize: async () => {
          await Promise.resolve();
          throw new Error("abac backend exploded");
        },
      });
      assert.equal(threw.ok, false);
      assert.equal(threw.error.code, "FORBIDDEN");
    });
  });

  void describe("RateLimiter", () => {
    void it("emits 429 headers with remaining-window retryAfterMs and falls back to IP for anonymous actors", async () => {
      const clock = new DeterministicClock(100_000);
      const cache = new InMemoryCacheAdapter(clock);
      const limiter = new RateLimiter({ cache, clock });
      const policy = { maxRequests: 1, windowMs: 10_000, keyBy: "actor" as const };
      const anonActor = makeActor({ subjectId: "anonymous", authMethod: "anonymous" });

      const first = await limiter.check({
        routeKey: "http:GET:/public",
        policy,
        request: makeRequest({ remoteIp: "198.51.100.1" }),
        tenantId: null,
        actor: anonActor,
      });
      assert.equal(first.ok, true);

      // Different IP with "anonymous" actor gets its own bucket
      const otherIp = await limiter.check({
        routeKey: "http:GET:/public",
        policy,
        request: makeRequest({ remoteIp: "198.51.100.2" }),
        tenantId: null,
        actor: anonActor,
      });
      assert.equal(otherIp.ok, true);

      // Advance 3500ms into the 10_000ms window and exceed limit for IP 1
      clock.advanceBy(3500);
      const blocked = await limiter.check({
        routeKey: "http:GET:/public",
        policy,
        request: makeRequest({ remoteIp: "198.51.100.1" }),
        tenantId: null,
        actor: anonActor,
      });
      assert.equal(blocked.ok, false);
      assert.equal(blocked.error.code, "RATE_LIMIT_EXCEEDED");
      assert.equal(blocked.error.retryAfterMs, 6500);
      const headers = blocked.error.details?.["headers"];
      assert.deepEqual(
        typeof headers === "object" && headers !== null && "x-ratelimit-limit" in headers
          ? {
              limit: headers["x-ratelimit-limit"],
              remaining:
                "x-ratelimit-remaining" in headers ? headers["x-ratelimit-remaining"] : undefined,
            }
          : null,
        { limit: "1", remaining: "0" },
      );
    });

    void it("emits Vary: Origin for non-matching origins when allowlist is non-empty and enforces failClosedOnCacheError", async () => {
      const limiter = new RateLimiter({
        cache: makeFailingCache("throw"),
        corsAllowlist: ["https://app.voloux.dev"],
        failClosedOnCacheError: true,
      });

      const secHeaders = limiter.buildSecurityHeaders("https://evil.example");
      assert.equal(secHeaders["vary"], "Origin");
      assert.equal(secHeaders["access-control-allow-origin"], undefined);

      const closedRes = await limiter.check({
        routeKey: "http:POST:/orders",
        policy: { maxRequests: 10, windowMs: 1000, keyBy: "ip" },
        request: makeRequest(),
        tenantId: "t-1",
        actor: makeActor(),
      });
      assert.equal(closedRes.ok, false);
      assert.equal(closedRes.error.code, "RATE_LIMIT_STORE_UNAVAILABLE");

      const failOpenLimiter = new RateLimiter({
        cache: makeFailingCache("err"),
        failClosedOnCacheError: false,
      });
      const openRes = await failOpenLimiter.check({
        routeKey: "http:POST:/orders",
        policy: { maxRequests: 10, windowMs: 1000, keyBy: "ip" },
        request: makeRequest(),
        tenantId: "t-1",
        actor: makeActor(),
      });
      assert.equal(openRes.ok, true);
    });
  });

  void describe("IdempotencyCoordinator", () => {
    void it("isolates records across actors, does not cache 5xx/429/408, and clears in_flight on throw", async () => {
      const clock = new DeterministicClock(50_000);
      const cache = new InMemoryCacheAdapter(clock);
      const coordinator = new IdempotencyCoordinator({
        cache,
        lockPort: cache,
        clock,
        ids: new DeterministicIdGenerator(),
      });
      const policy = { required: true, ttlMs: 60_000 };

      // Cross-actor isolation
      let actorCalls = 0;
      const runForActor = async (actorId: string) =>
        coordinator.execute({
          routeKey: "http:POST:/v1/pay",
          policy,
          idempotencyKey: "key-shared",
          tenantId: "t-1",
          actorId,
          validatedInput: { amount: 100 },
          runHandler: async () => {
            await Promise.resolve();
            actorCalls += 1;
            return { statusCode: 200, headers: {}, body: { call: actorCalls, actorId } };
          },
        });

      const a1 = await runForActor("actor-A");
      const a2 = await runForActor("actor-B");
      assert.equal(a1.ok && a2.ok, true);
      assert.equal(actorCalls, 2);

      // 5xx / 429 / 408 not cached
      await Promise.all(
        [500, 429, 408].map(async (statusCode) => {
          let attempts = 0;
          const execStatus = async () =>
            coordinator.execute({
              routeKey: `http:POST:/v1/status-${statusCode}`,
              policy,
              idempotencyKey: `k-${statusCode}`,
              tenantId: "t-1",
              actorId: "actor-A",
              validatedInput: { statusCode },
              runHandler: async () => {
                await Promise.resolve();
                attempts += 1;
                return { statusCode, headers: {}, body: { attempts } };
              },
            });
          const r1 = await execStatus();
          const r2 = await execStatus();
          assert.equal(r1.ok && r2.ok, true);
          assert.equal(attempts, 2);
        }),
      );

      // Handler throw clears in_flight so next retry succeeds
      let throwAttempts = 0;
      await assert.rejects(async () =>
        coordinator.execute({
          routeKey: "http:POST:/v1/throw",
          policy,
          idempotencyKey: "k-throw",
          tenantId: "t-1",
          actorId: "actor-A",
          validatedInput: { op: "charge" },
          runHandler: async () => {
            await Promise.resolve();
            throwAttempts += 1;
            throw new Error("downstream crashed");
          },
        }),
      );
      const retryAfterThrow = await coordinator.execute({
        routeKey: "http:POST:/v1/throw",
        policy,
        idempotencyKey: "k-throw",
        tenantId: "t-1",
        actorId: "actor-A",
        validatedInput: { op: "charge" },
        runHandler: async () => {
          await Promise.resolve();
          throwAttempts += 1;
          return { statusCode: 201, headers: {}, body: { ok: true } };
        },
      });
      assert.equal(retryAfterThrow.ok, true);
      assert.equal(throwAttempts, 2);
    });

    void it("distinguishes Date, Set, Map, and BigInt in canonical payload hashing and strips stale replay headers", async () => {
      const clock = new DeterministicClock(60_000);
      const cache = new InMemoryCacheAdapter(clock);
      const coordinator = new IdempotencyCoordinator({
        cache,
        clock,
        ids: new DeterministicIdGenerator(),
      });
      const policy = { required: true, ttlMs: 60_000 };

      const baseInput = {
        at: new Date("2026-01-01T00:00:00.000Z"),
        tags: new Set(["b", "a"]),
        meta: new Map([
          ["k2", 2],
          ["k1", 1],
        ]),
        amountMinor: 100n,
      };

      const initial = await coordinator.execute({
        routeKey: "http:POST:/v1/ledger",
        policy,
        idempotencyKey: "k-canon",
        tenantId: "t-1",
        actorId: "actor-1",
        validatedInput: baseInput,
        runHandler: async (): Promise<TransportResponse> => {
          await Promise.resolve();
          return {
            statusCode: 201,
            headers: {
              "x-correlation-id": "corr-stale",
              "x-ratelimit-remaining": "99",
              "x-custom": "keep-me",
            },
            body: { id: "tx-1" },
          };
        },
      });
      assert.equal(initial.ok, true);

      // Reordered Set/Map with identical values replays and strips stale correlation/rate-limit headers
      const replay = await coordinator.execute({
        routeKey: "http:POST:/v1/ledger",
        policy,
        idempotencyKey: "k-canon",
        tenantId: "t-1",
        actorId: "actor-1",
        responseHeaders: { "x-correlation-id": "corr-fresh", "x-ratelimit-remaining": "42" },
        validatedInput: {
          amountMinor: 100n,
          meta: new Map([
            ["k1", 1],
            ["k2", 2],
          ]),
          tags: new Set(["a", "b"]),
          at: new Date("2026-01-01T00:00:00.000Z"),
        },
        runHandler: async () => {
          await Promise.resolve();
          throw new Error("should replay from cache");
        },
      });
      assert.equal(replay.ok, true);
      assert.equal(replay.value.headers["x-idempotency-replayed"], "true");
      assert.equal(replay.value.headers["x-correlation-id"], "corr-fresh");
      assert.equal(replay.value.headers["x-ratelimit-remaining"], "42");
      assert.equal(replay.value.headers["x-custom"], "keep-me");

      // Mutating any of Date, Set, Map, or BigInt produces IDEMPOTENCY_PAYLOAD_MISMATCH
      const variants: readonly unknown[] = [
        { ...baseInput, at: new Date("2026-01-02T00:00:00.000Z") },
        { ...baseInput, tags: new Set(["a", "c"]) },
        { ...baseInput, meta: new Map([["k1", 1]]) },
        { ...baseInput, amountMinor: 101n },
      ];
      const mismatches = await Promise.all(
        variants.map(async (variant) =>
          coordinator.execute({
            routeKey: "http:POST:/v1/ledger",
            policy,
            idempotencyKey: "k-canon",
            tenantId: "t-1",
            actorId: "actor-1",
            validatedInput: variant,
            runHandler: async () => {
              await Promise.resolve();
              return { statusCode: 200, headers: {}, body: {} };
            },
          }),
        ),
      );
      for (const mismatch of mismatches) {
        assert.equal(mismatch.ok, false);
        assert.equal(mismatch.error.code, "IDEMPOTENCY_PAYLOAD_MISMATCH");
      }
    });
  });

  void describe("ProtocolErrorMapper", () => {
    void it("maps HTTP and gRPC status codes accurately and respects exposeErrorDetails: false", () => {
      const common = { path: "/v1/orders", correlationId: "corr-map", securityHeaders: {} };

      const expired = ProtocolErrorMapper.toResponse({
        ...common,
        protocol: "http",
        error: createPlatformFault({
          code: "VERSION_EXPIRED",
          faultClass: "ValidationFault",
          message: "Version expired.",
          retryable: false,
        }),
      });
      assert.equal(expired.statusCode, 410);

      const headersTooLarge = ProtocolErrorMapper.toResponse({
        ...common,
        protocol: "http",
        error: createPlatformFault({
          code: "HEADERS_TOO_LARGE",
          faultClass: "ValidationFault",
          message: "Headers too large.",
          retryable: false,
        }),
      });
      assert.equal(headersTooLarge.statusCode, 431);

      const entityDenied = ProtocolErrorMapper.toResponse({
        ...common,
        protocol: "grpc",
        error: authorizationFault("ENTITY_ACCESS_DENIED", "Denied."),
      });
      assert.equal(entityDenied.statusCode, 403);
      assert.equal(entityDenied.grpcStatusCode, 7);

      const bulkhead = ProtocolErrorMapper.toResponse({
        ...common,
        protocol: "grpc",
        error: transientFault("BULKHEAD_SATURATED", "Saturated."),
      });
      assert.equal(bulkhead.statusCode, 503);
      assert.equal(bulkhead.grpcStatusCode, 8);

      const deadline = ProtocolErrorMapper.toResponse({
        ...common,
        protocol: "grpc",
        error: transientFault("DEADLINE_EXCEEDED", "Timed out."),
      });
      assert.equal(deadline.statusCode, 504);
      assert.equal(deadline.grpcStatusCode, 4);

      const maskedInternal = ProtocolErrorMapper.toResponse({
        ...common,
        protocol: "http",
        error: internalFault("corr-map", "secret stack trace detail"),
        exposeErrorDetails: false,
      });
      assert.equal(maskedInternal.statusCode, 500);
      assert.equal(
        typeof maskedInternal.body === "object" &&
          maskedInternal.body !== null &&
          "detail" in maskedInternal.body
          ? maskedInternal.body.detail
          : null,
        "An internal server error occurred.",
      );

      const maskedValidation = ProtocolErrorMapper.toResponse({
        ...common,
        protocol: "http",
        error: validationFault(
          [{ path: "email", code: "INVALID", message: "bad email" }],
          "Invalid input.",
        ),
        exposeErrorDetails: false,
      });
      assert.equal(
        typeof maskedValidation.body === "object" &&
          maskedValidation.body !== null &&
          "fieldErrors" in maskedValidation.body,
        false,
      );
    });
  });

  void describe("ControllerExecutionPipeline", () => {
    void it("defends path :params against body overwrite, coerces only boolean/number query fields, and validates Content-Type", async () => {
      const pipeline = makePipeline();
      const contract = defineContract({
        protocol: "http",
        method: "POST",
        path: "/v1/items/:id",
        auth: { required: false, public: true, auditJustification: "unit test" },
        limits: { allowedMimeTypes: ["application/json"] },
        input: schema.object({
          id: schema.string(),
          search: schema.string(),
          active: schema.boolean(),
        }),
        output: schema.object({
          id: schema.string(),
          search: schema.string(),
          active: schema.boolean(),
        }),
        errors: [],
      });

      const controller = defineController({
        contract,
        inject: {},
        handle: async ({ input }) => {
          await Promise.resolve();
          return ok(input);
        },
      });

      // Missing Content-Type on non-empty body when allowedMimeTypes is set -> 415
      const missingCt = await pipeline.execute(
        controller,
        {},
        makeRequest({
          path: "/v1/items/path-id",
          params: { id: "path-id" },
          query: { search: "true", active: "true" },
          body: { id: "attacker-id" },
          rawBodyBytes: 24,
        }),
      );
      assert.equal(missingCt.statusCode, 415);

      // Path :id overrides body.id; string query ?search=true stays "true"; boolean ?active=true becomes true
      const okRes = await pipeline.execute(
        controller,
        {},
        makeRequest({
          path: "/v1/items/path-id",
          headers: { "content-type": "application/json; charset=utf-8" },
          params: { id: "path-id" },
          query: { search: "true", active: "true" },
          body: { id: "attacker-id" },
          rawBodyBytes: 24,
        }),
      );
      assert.equal(okRes.statusCode, 200);
      assert.deepEqual(okRes.body, { id: "path-id", search: "true", active: true });
    });

    void it("returns 504 DEADLINE_EXCEEDED on timeout and negotiates CBOR via Accept header", async () => {
      const pipeline = makePipeline();

      const slowController = defineController({
        contract: defineContract({
          protocol: "http",
          method: "GET",
          path: "/v1/slow",
          timeoutMs: 25,
          auth: { required: false, public: true, auditJustification: "timeout test" },
          input: schema.object({}),
          output: schema.object({ done: schema.boolean() }),
          errors: [],
        }),
        inject: {},
        handle: async ({ context }) => {
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, 250);
            context.deadlineSignal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                resolve();
              },
              { once: true },
            );
          });
          return ok({ done: true });
        },
      });

      const timedOut = await pipeline.execute(
        slowController,
        {},
        makeRequest({ method: "GET", path: "/v1/slow", body: {} }),
      );
      assert.equal(timedOut.statusCode, 504);
      assert.equal(
        typeof timedOut.body === "object" && timedOut.body !== null && "code" in timedOut.body
          ? timedOut.body.code
          : null,
        "DEADLINE_EXCEEDED",
      );

      const cborController = defineController({
        contract: defineContract({
          protocol: "http",
          method: "GET",
          path: "/v1/cbor",
          auth: { required: false, public: true, auditJustification: "cbor test" },
          input: schema.object({}),
          output: schema.object({ count: schema.number(), label: schema.string() }),
          errors: [],
        }),
        inject: {},
        handle: async () => {
          await Promise.resolve();
          return ok({ count: 7, label: "framed" });
        },
      });

      const cborRes = await pipeline.execute(
        cborController,
        {},
        makeRequest({
          method: "GET",
          path: "/v1/cbor",
          headers: { accept: "application/cbor" },
          body: {},
        }),
      );
      assert.equal(cborRes.statusCode, 200);
      assert.equal(cborRes.headers["content-type"], "application/cbor");
      assert.equal(cborRes.headers["vary"]?.includes("Accept"), true);
      assert.equal(cborRes.body instanceof Uint8Array, true);
      if (cborRes.body instanceof Uint8Array) {
        assert.deepEqual(CborCodec.decode(cborRes.body), { count: 7, label: "framed" });
      }
    });

    void it("enforces auth, authz, ingress validation, and egress stripping in executeStream()", async () => {
      const pipeline = makePipeline({
        apiKeys: {
          "stream-key": {
            actor: makeActor({ subjectId: "streamer", scopes: ["stream:read"] }),
            tenantId: "t-stream",
          },
        },
      });

      const streamController = defineController({
        contract: defineContract({
          protocol: "sse",
          method: "GET",
          path: "/v1/events",
          auth: { required: true, methods: ["api-key"], scopes: ["stream:read"] },
          input: schema.object({ allow: schema.boolean() }),
          output: schema.object({ seq: schema.number() }),
          errors: [],
        }),
        inject: {},
        authorize: ({ input }) => input.allow,
        handle: async () => {
          await Promise.resolve();
          return ok({ seq: 0 });
        },
        async *stream() {
          await Promise.resolve();
          const leakyChunk = { seq: 1, secretLeak: "must-be-stripped" };
          yield leakyChunk;
        },
      });

      const collect = async (req: TransportRequest): Promise<unknown[]> => {
        const items: unknown[] = [];
        for await (const chunk of pipeline.executeStream(streamController, {}, req)) {
          items.push(chunk);
        }
        return items;
      };

      // 1. Auth enforced
      const unauth = await collect(
        makeRequest({
          protocol: "sse",
          method: "GET",
          path: "/v1/events",
          query: { allow: "true" },
        }),
      );
      assert.equal(unauth.length, 1);
      assert.equal(
        typeof unauth[0] === "object" && unauth[0] !== null && "status" in unauth[0]
          ? unauth[0].status
          : null,
        401,
      );

      // 2. Ingress validation enforced
      const invalidInput = await collect(
        makeRequest({
          protocol: "sse",
          method: "GET",
          path: "/v1/events",
          headers: { "x-api-key": "stream-key" },
          query: { allow: "not-a-bool" },
        }),
      );
      assert.equal(invalidInput.length, 1);
      assert.equal(
        typeof invalidInput[0] === "object" &&
          invalidInput[0] !== null &&
          "status" in invalidInput[0]
          ? invalidInput[0].status
          : null,
        400,
      );

      // 3. Authz enforced
      const forbidden = await collect(
        makeRequest({
          protocol: "sse",
          method: "GET",
          path: "/v1/events",
          headers: { "x-api-key": "stream-key" },
          query: { allow: "false" },
        }),
      );
      assert.equal(forbidden.length, 1);
      assert.equal(
        typeof forbidden[0] === "object" && forbidden[0] !== null && "status" in forbidden[0]
          ? forbidden[0].status
          : null,
        403,
      );

      // 4. Egress strips undeclared fields
      const valid = await collect(
        makeRequest({
          protocol: "sse",
          method: "GET",
          path: "/v1/events",
          headers: { "x-api-key": "stream-key" },
          query: { allow: "true" },
        }),
      );
      assert.deepEqual(valid, [{ seq: 1 }]);
    });
  });
});
