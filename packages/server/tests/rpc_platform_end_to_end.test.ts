import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createPlatform,
  createRpcClient,
  defineContract,
  defineController,
  defineServiceCatalog,
  err,
  HttpTransportAdapter,
  InMemoryBrokerAdapter,
  InMemoryCacheAdapter,
  InMemoryDatabaseAdapter,
  InMemoryPqcCryptoAdapter,
  InMemoryTelemetryAdapter,
  ok,
  platformRpcTransport,
  RpcClientCompiler,
  RpcClientError,
  schema,
  ZeroNodeBundleAuditor,
} from "../dist/index.js";

async function collectAsyncIterable<TItem>(iterable: AsyncIterable<TItem>): Promise<TItem[]> {
  const items: TItem[] = [];
  const iterator = iterable[Symbol.asyncIterator]();
  const pull = async (): Promise<void> => {
    const next = await iterator.next();
    if (next.done === true) {
      return;
    }
    items.push(next.value);
    return pull();
  };
  await pull();
  return items;
}

void describe("RPC Client to PlatformRuntime End-to-End Integration", () => {
  void it("compiles zero-Node RPC clients and executes live HTTP, error, throw, SSE, and east-west ambient-context calls", async () => {
    const UserDtoSchema = schema.named("UserDto", {
      userId: schema.uuid(),
      email: schema.string().email().pii(),
      displayName: schema.string().min(1).max(100),
      role: schema.enum(["member", "admin"]),
      secretTaxId: schema.string().encrypted().blindIndexed().optional(),
    });

    const getUserContract = defineContract({
      protocol: "http",
      method: "GET",
      path: "/v1/users/:userId",
      auth: { required: false, public: true, auditJustification: "RPC integration test endpoint" },
      input: schema.object({
        userId: schema.uuid(),
        includePermissions: schema.boolean().optional(),
      }),
      output: schema.object({
        user: UserDtoSchema,
        observedTraceId: schema.string(),
        observedTenantId: schema.string(),
      }),
      errors: ["UserNotFound", "AccountSuspended"] as const,
    });

    const watchStatusContract = defineContract({
      protocol: "sse",
      path: "/v1/users/:userId/status",
      auth: { required: false, public: true, auditJustification: "SSE stream integration test" },
      input: schema.object({ userId: schema.uuid() }),
      output: schema.object({
        userId: schema.uuid(),
        status: schema.enum(["online", "away", "offline"]),
      }),
      errors: ["UserNotFound"] as const,
    });

    const UsersServiceCatalog = defineServiceCatalog("users", {
      version: "1.4.0",
      operations: { getUser: getUserContract, watchUserStatus: watchStatusContract },
    });

    const compiled = RpcClientCompiler.compile(UsersServiceCatalog, {
      packageName: "@acme/users-client",
    });
    assert.equal(compiled.zeroNodeAuditPassed, true);
    assert.deepEqual(compiled.exportedDtoNames, ["UserDto"]);
    assert.equal(ZeroNodeBundleAuditor.audit(compiled.files).passed, true);

    const userId = "01947100-0000-7000-8000-000000000001";
    const missingId = "01947100-0000-7000-8000-000000000099";

    const getUserController = defineController({
      contract: getUserContract,
      inject: {},
      handle: async ({ input, context }) => {
        await Promise.resolve();
        if (input.userId === missingId) {
          return err("UserNotFound");
        }
        return ok({
          user: {
            userId: input.userId,
            email: "ada@acme.test",
            displayName: "Ada Lovelace",
            role: "admin" as const,
          },
          observedTraceId: context.traceId,
          observedTenantId: context.tenantId ?? "none",
        });
      },
    });

    const watchStatusController = defineController({
      contract: watchStatusContract,
      inject: {},
      handle: async () => {
        await Promise.resolve();
        return err("UserNotFound");
      },
      async *stream({ input }) {
        await Promise.resolve();
        yield { userId: input.userId, status: "online" as const };
        yield { userId: input.userId, status: "away" as const };
      },
    });

    const platform = createPlatform({
      service: { name: "users-api", version: "1.4.0", environment: "test" },
      transport: new HttpTransportAdapter({ port: 0, host: "127.0.0.1" }),
      database: new InMemoryDatabaseAdapter(),
      cache: new InMemoryCacheAdapter(),
      broker: new InMemoryBrokerAdapter(),
      crypto: new InMemoryPqcCryptoAdapter(),
      telemetry: new InMemoryTelemetryAdapter(),
      controllers: [getUserController, watchStatusController],
    });
    const started = await platform.start();
    assert.equal(started.ok, true);
    const addr = platform.getAddress();
    assert.ok(addr !== null);
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const client = createRpcClient(UsersServiceCatalog, { baseUrl });
      const okRes = await client.getUser({ userId, includePermissions: true });
      assert.equal(okRes.ok, true);
      assert.equal(okRes.value.user.displayName, "Ada Lovelace");

      const errRes = await client.getUser({ userId: missingId });
      assert.equal(errRes.ok, false);
      assert.equal(errRes.error.code, "UserNotFound");

      await assert.rejects(
        async () => client.withThrow().getUser({ userId: missingId }),
        (thrown: unknown) =>
          thrown instanceof RpcClientError && thrown.rpcError.code === "UserNotFound",
      );

      const updates = await collectAsyncIterable(client.watchUserStatus({ userId }));
      assert.deepEqual(
        updates.map((u) => u.status),
        ["online", "away"],
      );

      const eastWestClient = createRpcClient(UsersServiceCatalog, {
        baseUrl,
        transport: platformRpcTransport({
          baseUrl,
          ambientContext: platform.ambientContext,
          clock: platform.clock,
        }),
      });
      const eastWestRes = await platform.ambientContext.run(
        {
          correlationId: "corr-ew-1",
          traceId: "abcdef0123456789abcdef0123456789",
          spanId: "1234567890abcdef",
          tenantId: "tenant-east-west",
          tenantTier: "enterprise",
          actor: null,
          deadlineSignal: new AbortController().signal,
          deadlineAtMonotonicMs: platform.clock.monotonicMs() + 5000,
          idempotencyKey: null,
          activeTransaction: null,
          isPublicRoute: false,
          recentWrites: new Map(),
          fencingTokens: new Map(),
        },
        async () => eastWestClient.getUser({ userId }),
      );
      assert.equal(eastWestRes.ok, true);
      assert.equal(eastWestRes.value.observedTraceId, "abcdef0123456789abcdef0123456789");
      assert.equal(eastWestRes.value.observedTenantId, "tenant-east-west");
    } finally {
      await platform.stop();
    }
  });
});
