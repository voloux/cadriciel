[Voloux Documentation Hub](../README.md) / Server Platform

# Voloux Server API Usage Guide

`@voloux/server` is a provider-agnostic, six-layer TypeScript backend platform for Node.js with zero external runtime dependencies. Application engineers declare schemas, domain invariants, business rules, and cloud-neutral resource intents. The platform runtime executes transport framing, authentication, authorization, transactions, caching, observability, and post-quantum cryptography across replaceable adapters.

## Prerequisites

Verify runtime and compiler settings before building services with `@voloux/server`. Production deployments require native post-quantum primitives, while local development can run on the audited Node.js 22 compatibility path.

- **Node.js runtime:** Use Node.js `>=24.7.0` linked against OpenSSL 3.5 LTS or newer for native `ML-KEM-768`, `ML-DSA-65`, `SLH-DSA-SHA2-128s`, and hybrid TLS 1.3 (`X25519MLKEM768`). Node.js `>=22.20.0` works for development or staged rollouts when services set `allowNode22Shim: true` explicitly.
- **TypeScript compiler:** Enable `strict: true`, `exactOptionalPropertyTypes: true`, and `noUncheckedIndexedAccess: true` in `tsconfig.json` to preserve end-to-end contract, domain, and repository type safety.
- **Root of trust:** Supply production cryptographic roots from a cloud KMS or HSM via `secretRef(...)` rather than static repository key files.

## Task and Subpath Navigation Matrix

Route each engineering task to the matching guide and `@voloux/server` subpath export.

| Engineering Task                                                           | Documentation Guide                                               | Primary Subpath Exports                                                                                                                                                               |
| :------------------------------------------------------------------------- | :---------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Author schemas, contracts, controllers, services, and repositories         | [API Reference](./api-reference.md)                               | `@voloux/server/schema-engine`, `@voloux/server/api-contract`, `@voloux/server/controller`, `@voloux/server/service`, `@voloux/server/internal-service`, `@voloux/server/persistence` |
| Wire layered config, workload identity, preflight, and post-quantum crypto | [Configuration and Operations](./configuration-and-operations.md) | `@voloux/server/config`, `@voloux/server/bootstrap`, `@voloux/server/crypto`, `@voloux/server/cli`                                                                                    |
| Declare cloud-agnostic resources, provisioners, and typed RPC clients      | [Infrastructure and RPC](./infrastructure-and-rpc.md)             | `@voloux/server/infrastructure`, `@voloux/server/rpc-client`, `@voloux/server/rpc-runtime`                                                                                            |
| Follow end-to-end recipes, zero-mocking tests, and adapter conformance     | [Patterns and Testing](./patterns-and-testing.md)                 | `@voloux/server/bootstrap`, `@voloux/server/conformance`, `@voloux/server/database-cache`                                                                                             |

_Source: `packages/server/package.json` `exports` map and `docs/server/` guide layout._

## Architectural Topology

Dependencies flow strictly downward from Layer 1 contracts to Layer 6 adapters. Static lint rules in `packages/server/oxlint.config.ts` and `ArchitectureBoundaryAuditor` reject upward imports and vendor SDK leaks inside business layers.

```mermaid
flowchart TD
  L1["Layer 1: API Contract (@voloux/server/api-contract)"]
  L2["Layer 2: Controller (@voloux/server/controller)"]
  L3["Layer 3: Service (@voloux/server/service)"]
  L4["Layer 4: InternalService (@voloux/server/internal-service)"]
  L5["Layer 5: Persistence (@voloux/server/persistence)"]
  L6["Layer 6: Database & Cache (@voloux/server/database-cache)"]
  SUB["Cross-Layer Substrate: Schema Engine · Result Pipeline · Domain · Ports · Context · DI · Observability · Crypto"]

  L1 --> L2
  L2 --> L3
  L3 --> L4
  L4 --> L5
  L5 --> L6
  L1 -.-> SUB
  L2 -.-> SUB
  L3 -.-> SUB
  L4 -.-> SUB
  L5 -.-> SUB
  L6 -.-> SUB
```

Every layer boundary translates payloads cleanly. Wire DTOs stop at Layer 3 mappers, branded domain models govern Layer 4, and encrypted storage records leave Layer 5 through abstract storage ports.

## Subpath Export Inventory

Import from the root `@voloux/server` barrel for application entrypoints, or import narrow subpaths to enforce strict module boundaries. Universal subpaths contain zero `node:*` imports and run safely in browsers, edge workers, and shared packages.

| Subpath                            | Purpose                                                                                               | Runtime Boundary |
| :--------------------------------- | :---------------------------------------------------------------------------------------------------- | :--------------- |
| `@voloux/server`                   | Root barrel re-exporting all layers, substrates, adapters, compilers, and types                       | Node.js          |
| `@voloux/server/schema-engine`     | Schema constructors, compiled validators, OpenAPI/AsyncAPI/Protobuf emitters, and diff engine         | Universal ES2024 |
| `@voloux/server/result-pipeline`   | Discriminated `Result`, five canonical fault builders, guards, and boundary containment               | Universal ES2024 |
| `@voloux/server/domain`            | `ValueObject`, `Entity`, `AggregateRoot`, branded IDs, clocks, and UUIDv7 generators                  | Universal ES2024 |
| `@voloux/server/ports`             | Provider-agnostic storage, cache, lock, broker, bucket, search, crypto, and transport interfaces      | Universal ES2024 |
| `@voloux/server/api-contract`      | Layer 1 `defineContract`, `defineServiceCatalog`, version router, wire framer, and CBOR codec         | Universal ES2024 |
| `@voloux/server/rpc-runtime`       | Zero-Node Web Fetch RPC client runtime (`createRpcClient`, `RpcClientError`, `WebFetchRpcTransport`)  | Universal ES2024 |
| `@voloux/server/execution-context` | `AsyncLocalStorage` ambient context store and W3C Trace Context header propagator                     | Node.js          |
| `@voloux/server/di`                | Acyclic dependency injection container, typed tokens, and reverse-order disposal                      | Node.js          |
| `@voloux/server/observability`     | Automatic boundary spans, schema-driven PII/secret redactor, OTLP adapter, and audit ledger           | Node.js          |
| `@voloux/server/crypto`            | Post-quantum envelope encryption, blind indexes, RFC 9964 tokens, and runtime inspector               | Node.js          |
| `@voloux/server/controller`        | Layer 2 controller factories, authentication, authorization, rate limiting, and idempotency           | Node.js          |
| `@voloux/server/service`           | Layer 3 services, mappers, unit of work, compensating sagas, outbox/inbox, and resilience             | Node.js          |
| `@voloux/server/internal-service`  | Layer 4 caller-agnostic business services, distributed locks with fencing, and entity authorization   | Node.js          |
| `@voloux/server/persistence`       | Layer 5 repositories, `TypedStore`, L1/L2 caching with singleflight, field encryption, and guardrails | Node.js          |
| `@voloux/server/database-cache`    | Layer 6 pooling, failover, drift guard, HTTP/WS/SSE, Postgres, Valkey, NATS, and in-memory adapters   | Node.js          |
| `@voloux/server/config`            | Six-tier config loader, `secretRef`, `defineSettings`, capability checks, and hot-reload store        | Node.js          |
| `@voloux/server/infrastructure`    | Ten cloud-agnostic resource primitives, topology compiler, provisioner drivers, and static auditors   | Node.js          |
| `@voloux/server/rpc-client`        | RPC client package compiler, zero-Node bundle auditor, runtime client, and east-west transport        | Node.js          |
| `@voloux/server/bootstrap`         | Workload identity detector, preflight pipeline, lag shedding, graceful shutdown, and test runtime     | Node.js          |
| `@voloux/server/conformance`       | Six shared black-box behavioral conformance suites for adapters, redaction, and RPC                   | Node.js          |
| `@voloux/server/cli`               | Programmatic `ServerCliRunner` powering the `voloux-server` binary                                    | Node.js          |

_Source: `packages/server/package.json` `exports` field and `packages/server/oxlint.config.ts`._

## Five-Minute Quick Start

Build a complete, end-to-end multi-tenant note endpoint across all six layers and execute it with `createTestRuntime`. Every boundary preserves static TypeScript inference without manual type casts.

### 1. Declare the Layer 1 Contract and Domain Model

Define the wire schema, literal error union, and invariant-enforcing `AggregateRoot` first. TypeScript propagates the `errors` tuple to downstream controllers automatically.

```ts
import { AggregateRoot, createBrandedId, defineContract, err, ok, schema } from "@voloux/server";

import type { EntityId, Result } from "@voloux/server";

type NoteId = EntityId<"NoteId">;

type NoteRecord = {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly tenantId?: string;
  readonly version?: number;
};

class NoteAggregate extends AggregateRoot<
  NoteId,
  { readonly title: string; readonly body: string }
> {
  private constructor(id: NoteId, title: string, body: string) {
    super(id, { title, body });
  }

  static create(input: {
    readonly id: string;
    readonly title: string;
    readonly body: string;
    readonly nowMs: number;
    readonly eventId: string;
  }): Result<NoteAggregate, "EmptyTitle"> {
    if (input.title.trim().length === 0) {
      return err("EmptyTitle");
    }
    const note = new NoteAggregate(
      createBrandedId("NoteId", input.id),
      input.title.trim(),
      input.body,
    );
    note.recordEvent({
      eventId: input.eventId,
      eventType: "NoteCreated",
      aggregateId: note.id,
      aggregateType: "NoteAggregate",
      occurredAtMs: input.nowMs,
      version: note.version,
      payload: { title: note.props.title },
    });
    return ok(note);
  }

  get title(): string {
    return this.props.title;
  }

  get body(): string {
    return this.props.body;
  }
}

export const createNoteContract = defineContract({
  name: "createNote",
  protocol: "http",
  method: "POST",
  path: "/v1/notes",
  auth: { required: true, scopes: ["notes:write"] },
  idempotency: { required: true, ttlMs: 60_000 },
  input: schema.object({
    title: schema.string().min(1).max(120),
    body: schema.string().min(1).encrypted(),
  }),
  output: schema.object({ noteId: schema.string(), title: schema.string() }),
  errors: ["EmptyTitle", "StorageFailed"] as const,
});
```

### 2. Wire Layers 5, 4, 3, and 2

Connect the repository, internal service, orchestrating service, and controller. Notice how `defineRepository` enforces tenant scoping and encrypts `body` transparently.

```ts
import {
  defineAclMapper,
  defineController,
  defineInternalService,
  defineRepository,
  defineService,
  err,
  ok,
} from "@voloux/server";

const noteRepo = defineRepository<
  NoteRecord,
  { readonly save: (note: NoteAggregate) => Promise<Result<NoteRecord, "StorageFailed">> }
>({
  name: "noteRepo",
  collection: "notes",
  tenantScoped: true,
  encryptedFields: ["body"],
  cache: { mode: "cache-aside", ttlMs: 30_000 },
  methods: ({ store }) => ({
    save: async (note) => {
      const saved = await store.saveAggregate(
        note,
        { id: note.id, title: note.title, body: note.body },
        { isNew: true },
      );
      return saved.ok ? ok(saved.value) : err("StorageFailed");
    },
  }),
});

const noteInternal = defineInternalService({
  name: "noteInternal",
  inject: { repo: noteRepo },
  auditMethods: ["persistNote"],
  methods: ({ deps }) => ({
    persistNote: async (note: NoteAggregate): Promise<Result<NoteAggregate, "StorageFailed">> => {
      const saved = await deps.repo.save(note);
      return saved.ok ? ok(note) : err(saved.error);
    },
  }),
});

const noteService = defineService({
  name: "noteService",
  inject: { notes: noteInternal },
  requiredCapabilities: ["acidTransactions"],
  methods: ({ deps, tx, clock, ids }) => {
    const mapper = defineAclMapper({
      toDomain: (dto: { readonly title: string; readonly body: string }) =>
        NoteAggregate.create({
          id: ids.nextId(),
          title: dto.title,
          body: dto.body,
          nowMs: clock.nowMs(),
          eventId: ids.nextId(),
        }),
      toDto: (note: NoteAggregate) => ({ noteId: note.id, title: note.title }),
    });

    return {
      createNote: async (input: { readonly title: string; readonly body: string }) => {
        const domainRes = mapper.toDomain(input);
        if (!domainRes.ok) {
          return err(domainRes.error);
        }
        const txRes = await tx.run(async () => {
          const persisted = await deps.notes.persistNote(domainRes.value);
          return persisted.ok ? ok(mapper.toDto(persisted.value)) : err(persisted.error);
        });
        if (!txRes.ok) {
          return err("StorageFailed" as const);
        }
        return ok(txRes.value);
      },
    };
  },
});

const createNoteController = defineController({
  contract: createNoteContract,
  inject: { service: noteService },
  handle: async ({ input, deps }) => deps.service.createNote(input),
});
```

### 3. Boot, Issue a Token, and Dispatch a Request

Start an isolated in-memory runtime with `createTestRuntime`, issue a post-quantum signed token, and verify both happy-path execution and fail-closed RFC 9457 error translation.

```ts
import { createTestRuntime } from "@voloux/server";

const env = createTestRuntime({
  repositories: [noteRepo],
  internalServices: [noteInternal],
  services: [noteService],
  controllers: [createNoteController],
});

const started = await env.runtime.start();
if (!started.ok) {
  throw new Error(`Preflight failed: ${started.error.message}`);
}

const nowSec = Math.floor(env.clock.nowMs() / 1000);
const tokenRes = await env.runtime.tokenCodec.issue({
  sub: "user-1",
  tenantId: "tenant-acme",
  scopes: ["notes:write"],
  roles: ["editor"],
  iat: nowSec,
  exp: nowSec + 600,
});
if (!tokenRes.ok) {
  throw new Error(tokenRes.error.message);
}

const response = await env.runtime.dispatch({
  protocol: "http",
  method: "POST",
  path: "/v1/notes",
  headers: { authorization: `Bearer ${tokenRes.value.token}`, "idempotency-key": "note-idem-001" },
  query: {},
  params: {},
  body: { title: "Launch Plan", body: "Confidential roadmap", unexpectedField: "stripped" },
  rawBodyBytes: 96,
  remoteIp: "127.0.0.1",
  signal: new AbortController().signal,
});

console.log(response.statusCode, response.body);
await env.runtime.stop();
```

Switch to a live HTTP server in production by wiring `createPlatform` with `httpTransport({ port: 8443, http2: true })` or resolving adapters dynamically with `bootstrapPlatform`. See [Configuration and Operations](./configuration-and-operations.md) for production setup.

## Verification

Run the built-in CLI audits and workspace checks to validate post-quantum runtime support, layer boundaries, types, and tests.

```bash
npx voloux-server audit runtime
npx voloux-server audit boundaries packages/server/src
npx voloux-server audit native packages/server/src
pnpm --filter @voloux/server run check-types
pnpm --filter @voloux/server run test
```

A zero exit code on every command confirms clean strict compilation, zero layer-boundary violations, and passing verification across all 20 scoped element suites and four system-wide suites. Each element folder under `packages/server/src/<element>/README.md` provides a local reference for its exports, options, and scoped test command.
