# Domain Modeling Substrate

`@voloux/server/domain` provides tactical domain-driven design primitives, nominal identifier branding, clock and identifier ports, and deterministic test fakes for `@voloux/server`. Domain models remain isolated from infrastructure drivers and vendor SDKs by depending solely on these building blocks. This module is a universal ES2024 substrate with zero `node:*` imports.

## Responsibilities

- **Deeply immutable value objects:** Clones and deeply freezes property graphs in `ValueObject` while providing cycle-safe structural equality across primitives, collections, dates, regular expressions, and binary views.
- **Identity-driven entities and aggregates:** Enforces non-empty identifiers in `Entity` and manages optimistic concurrency versions plus frozen uncommitted `DomainEvent` queues in `AggregateRoot`.
- **Nominal identifier branding:** Brands string identifiers at compile time through `DOMAIN_BRAND`, `Brand`, `EntityId`, and `createBrandedId` to block accidental cross-entity identifier swaps.
- **Time and identifier abstraction:** Defines `ClockPort` and `IdGeneratorPort` with production implementations (`SystemClock`, `UuidV7IdGenerator`) and deterministic test fakes (`DeterministicClock`, `DeterministicIdGenerator`).

## Usage

```ts
import {
  AggregateRoot,
  createBrandedId,
  DeterministicClock,
  DeterministicIdGenerator,
  ValueObject,
} from "@voloux/server/domain";

import type { DomainEvent, EntityId } from "@voloux/server/domain";

type OrderId = EntityId<"Order">;

class Money extends ValueObject<{ readonly cents: number; readonly currency: string }> {
  static of(cents: number, currency: string): Money {
    return new Money({ cents, currency });
  }
}

class Order extends AggregateRoot<OrderId, { readonly total: Money }> {
  static place(id: OrderId, total: Money, eventId: string, nowMs: number): Order {
    const order = new Order(id, { total }, 1);
    order.recordEvent({
      eventId,
      eventType: "order.placed",
      aggregateId: id,
      aggregateType: "Order",
      occurredAtMs: nowMs,
      version: order.version,
      payload: { total: total.toProps() },
    });
    return order;
  }
}

const clock = new DeterministicClock();
const ids = new DeterministicIdGenerator("01947100");
const orderId = createBrandedId("Order", ids.nextId());
const order = Order.place(orderId, Money.of(4_500, "USD"), ids.nextId(), clock.nowMs());
const uncommitted: readonly DomainEvent[] = order.pullEvents();
console.log(order.id, uncommitted.length);
```

## Exports, Props, and Options

`@voloux/server/domain` exports the runtime primitives, fakes, constants, and TypeScript types summarized below.

### Primitives, Fakes, and Constants

| Export                               | Kind           | Signature and Defaults                                                          | Constraints and Behavior                                                                                                                                                                                                        |
| :----------------------------------- | :------------- | :------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ValueObject<TProps>`                | Abstract class | `protected constructor(props)`                                                  | Deeply clones and freezes `props` (`Date`, `RegExp`, `ArrayBuffer`, typed arrays, `Array`, `Map`, `Set`, plain objects); exposes `equals(other)` (prototype and cycle-safe deep equality) and `toProps()` (cloned frozen copy). |
| `Entity<TId, TProps>`                | Abstract class | `protected constructor(id, props)`                                              | Throws `RangeError` if `id.trim().length === 0`; shallowly freezes `props`; `equals(other)` compares prototype and `id`.                                                                                                        |
| `AggregateRoot<TId, TProps, TEvent>` | Abstract class | `protected constructor(id, props, version = 1)`                                 | Extends `Entity`; throws `RangeError` unless `version` is an integer `>= 1`; exposes `version`, `incrementVersion()`, `recordEvent(event)` (deep-cloned and deep-frozen), `peekEvents()`, `pullEvents()`, and `clearEvents()`.  |
| `createBrandedId`                    | Function       | `createBrandedId(tag, value)`                                                   | Returns `Brand<string, TTag>`; throws `TypeError` when `tag` or `value` is empty or whitespace.                                                                                                                                 |
| `DOMAIN_BRAND`                       | Constant       | `unique symbol`                                                                 | Symbol key (`Symbol("voloux.server.domain.brand")`) backing nominal `Brand` intersections.                                                                                                                                      |
| `SystemClock`                        | Class          | `new SystemClock()`                                                             | Implements `ClockPort` using `Date.now()`, `Date.prototype.toISOString()`, and `globalThis.performance.now()`.                                                                                                                  |
| `DeterministicClock`                 | Class          | `new DeterministicClock(initialMs = 1_765_884_708_000, initialMonotonicMs = 0)` | Implements `ClockPort` plus `advanceBy(deltaMs)` and `setNowMs(epochMs)`; throws `RangeError` on non-finite timestamps or negative monotonic deltas.                                                                            |
| `DeterministicIdGenerator`           | Class          | `new DeterministicIdGenerator(prefixHex = "01947100")`                          | Implements `IdGeneratorPort` plus `reset()`; validates 1–8 hex characters (zero-padded to eight); emits deterministic UUIDv7 strings up to the 48-bit counter limit (`281_474_976_710_655`).                                    |
| `UuidV7IdGenerator`                  | Class          | `new UuidV7IdGenerator(clock = new SystemClock(), options?)`                    | Emits RFC 9562 Version 7 UUIDs with a monotonic 12-bit per-millisecond sequence (`0–4095`); rejects timestamps outside `0–281_474_976_710_655`.                                                                                 |

_Source: `packages/server/src/domain/index.ts`, `constants/`, `primitives/`, and `fakes/`._

### Types and `UuidV7IdGenerator` Options

| Export or Option                                | Type                              | Default                                | Constraints and Behavior                                                                                                                  |
| :---------------------------------------------- | :-------------------------------- | :------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- |
| `Brand<TValue, TTag>`                           | Type                              | N/A                                    | Intersects `TValue` with `{ readonly [DOMAIN_BRAND]: TTag }` for zero-overhead nominal typing.                                            |
| `EntityId<TEntity>`                             | Type                              | N/A                                    | Shorthand alias for `Brand<string, TEntity>`.                                                                                             |
| `DomainEvent<TType, TPayload>`                  | Interface                         | `TType = string`, `TPayload = unknown` | Readonly event envelope with `eventId`, `eventType`, `aggregateId`, `aggregateType`, `occurredAtMs`, `version`, and `payload`.            |
| `ClockPort`                                     | Interface                         | N/A                                    | Declares `nowMs()`, `nowIso()`, and `monotonicMs()` for wall-clock and monotonic time access.                                             |
| `IdGeneratorPort`                               | Interface                         | N/A                                    | Declares `nextId(): string` for decoupled identifier generation.                                                                          |
| `UuidV7IdGenerator` `options.randomCounterSeed` | `boolean \| undefined`            | `false`                                | Seeds the 12-bit sequence counter from random bytes on millisecond ticks instead of starting at zero.                                     |
| `UuidV7IdGenerator` `options.maxClockDriftMs`   | `number \| undefined`             | `undefined`                            | Upper bound in milliseconds between logical UUID timestamp and `clock.nowMs()`; throws `RangeError` if negative, non-finite, or exceeded. |
| `UuidV7IdGenerator` `options.onClockRollback`   | `"clamp" \| "throw" \| undefined` | `"clamp"`                              | Clamps logical time forward on wall-clock regression or throws `RangeError` when set to `"throw"`.                                        |
| `UuidV7IdGenerator` `options.getRandomValues`   | `(buf: Uint8Array) => Uint8Array` | `globalThis.crypto.getRandomValues`    | Custom entropy source for filling the 16-byte UUID buffer in deterministic tests.                                                         |

_Source: `packages/server/src/domain/types/` and `fakes/uuid_v7_id_generator.ts`._

## Layout and Scoped Tests

- **`constants/`:** Exports the `DOMAIN_BRAND` unique symbol.
- **`primitives/`:** Exports `ValueObject`, `Entity`, `AggregateRoot`, and `createBrandedId`.
- **`fakes/`:** Exports `SystemClock`, `DeterministicClock`, `UuidV7IdGenerator`, and `DeterministicIdGenerator`.
- **`types/`:** Exports `Brand`, `EntityId`, `DomainEvent`, `ClockPort`, and `IdGeneratorPort`.
- **`tests/`:** Unit test suite in `domain.test.ts`.

Build the package before running the scoped test file because tests import compiled JavaScript artifacts from `packages/server/dist/domain/`.

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/domain/tests/domain.test.ts
```
