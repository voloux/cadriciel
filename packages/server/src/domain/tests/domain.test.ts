import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AggregateRoot,
  createBrandedId,
  DeterministicClock,
  DeterministicIdGenerator,
  Entity,
  UuidV7IdGenerator,
  ValueObject,
} from "../../../dist/domain/index.js";

import type { Brand, ClockPort, DomainEvent } from "../../../dist/domain/index.js";

class MoneyVo extends ValueObject<{ readonly amount: number; readonly currency: string }> {
  static create(amount: number, currency: string): MoneyVo {
    return new MoneyVo({ amount, currency });
  }
}

class OtherMoneyVo extends ValueObject<{ readonly amount: number; readonly currency: string }> {
  static create(amount: number, currency: string): OtherMoneyVo {
    return new OtherMoneyVo({ amount, currency });
  }
}

class ComplexVo extends ValueObject<Readonly<Record<string, unknown>>> {
  static create(props: Readonly<Record<string, unknown>>): ComplexVo {
    return new ComplexVo(props);
  }
}

type OrderId = Brand<string, "OrderId">;

class OrderEntity extends Entity<OrderId, { readonly status: string }> {
  static create(id: OrderId, status: string): OrderEntity {
    return new OrderEntity(id, { status });
  }
}

class InvoiceEntity extends Entity<OrderId, { readonly status: string }> {
  static create(id: OrderId, status: string): InvoiceEntity {
    return new InvoiceEntity(id, { status });
  }
}

type OrderPlacedEvent = DomainEvent<
  "OrderPlaced",
  {
    readonly items: readonly string[];
    readonly meta: { readonly nested: number };
    readonly bytes: Uint8Array;
  }
>;

class OrderAggregate extends AggregateRoot<OrderId, { readonly total: number }, OrderPlacedEvent> {
  static create(id: OrderId, total: number, version?: number): OrderAggregate {
    return new OrderAggregate(id, { total }, version);
  }

  place(event: OrderPlacedEvent): number {
    this.recordEvent(event);
    return this.incrementVersion();
  }
}

void describe("domain", () => {
  void describe("ValueObject", () => {
    void it("enforces deep immutability and deep equality across Date, TypedArrays, RegExp, Map, Set, ArrayBuffer, NaN, -0/+0, nested VO, and circular refs", () => {
      const sourceBytes = new Uint8Array([1, 2, 3, 4]);
      const sourceBuf = new Uint8Array([9, 8, 7]).buffer;
      const sourceDate = new Date("2026-12-17T00:00:00.000Z");
      const sourceMap = new Map<string, { readonly n: number }>([
        ["a", { n: 1 }],
        ["b", { n: 2 }],
      ]);
      const sourceSet = new Set<unknown>([10, { tag: "x" }]);
      const nestedMoney = MoneyVo.create(500, "USD");

      const left = ComplexVo.create({
        date: sourceDate,
        bytes: sourceBytes,
        subBytes: sourceBytes.subarray(1, 3),
        buf: sourceBuf,
        regex: /^order-\d+$/i,
        map: sourceMap,
        set: sourceSet,
        nanVal: Number.NaN,
        zeroVal: -0,
        money: nestedMoney,
      });

      // Mutating original inputs must not affect cloned ValueObject state
      sourceBytes[0] = 99;
      sourceDate.setUTCFullYear(1999);
      sourceMap.set("c", { n: 3 });
      sourceSet.add(999);

      const props = left.toProps();
      assert.equal(Object.isFrozen(props), true);
      assert.ok(props["money"] instanceof MoneyVo);
      assert.ok(props["bytes"] instanceof Uint8Array);
      assert.equal(props["bytes"][0], 1);

      const right = ComplexVo.create({
        date: new Date("2026-12-17T00:00:00.000Z"),
        bytes: new Uint8Array([1, 2, 3, 4]),
        subBytes: new Uint8Array([2, 3]),
        buf: new Uint8Array([9, 8, 7]).buffer,
        regex: /^order-\d+$/i,
        // Reversed insertion order for Map and Set
        map: new Map<string, { readonly n: number }>([
          ["b", { n: 2 }],
          ["a", { n: 1 }],
        ]),
        set: new Set<unknown>([{ tag: "x" }, 10]),
        nanVal: Number.NaN,
        zeroVal: 0,
        money: MoneyVo.create(500, "USD"),
      });

      assert.equal(left.equals(right), true);

      // Date must not equal plain empty object, and distinct VO classes must not be equal
      const dateVo = ComplexVo.create({ v: new Date("2026-12-17T00:00:00.000Z") });
      const plainVo = ComplexVo.create({ v: {} });
      assert.equal(dateVo.equals(plainVo), false);
      assert.equal(MoneyVo.create(10, "USD").equals(OtherMoneyVo.create(10, "USD")), false);

      // Circular references in clone & equality
      const circA: Record<string, unknown> = { label: "node" };
      circA["self"] = circA;
      const circB: Record<string, unknown> = { label: "node" };
      circB["self"] = circB;
      const circC: Record<string, unknown> = { label: "other" };
      circC["self"] = circC;

      const voCircA = ComplexVo.create({ root: circA });
      const voCircB = ComplexVo.create({ root: circB });
      const voCircC = ComplexVo.create({ root: circC });
      assert.equal(voCircA.equals(voCircB), true);
      assert.equal(voCircA.equals(voCircC), false);
    });
  });

  void describe("Entity, AggregateRoot, and createBrandedId", () => {
    void it("enforces identity equality, id/version invariants, and branded ID validation", () => {
      const id = createBrandedId("OrderId", "ord_01");
      assert.equal(id, "ord_01");
      assert.throws(() => createBrandedId("OrderId", "   "), TypeError);
      assert.throws(() => createBrandedId("   ", "ord_01"), TypeError);

      const a = OrderEntity.create(id, "draft");
      const b = OrderEntity.create(id, "paid");
      const diffClass = InvoiceEntity.create(id, "draft");
      assert.equal(a.equals(b), true);
      assert.equal(a.equals(diffClass), false);
      assert.equal(a.equals(null), false);

      // Empty/whitespace id & invalid versions throw RangeError
      const blankId = createBrandedId("OrderId", "ok");
      assert.equal(blankId, "ok");
      assert.throws(() => OrderAggregate.create(id, 100, 0), RangeError);
      assert.throws(() => OrderAggregate.create(id, 100, -1), RangeError);
      assert.throws(() => OrderAggregate.create(id, 100, 1.5), RangeError);
      assert.throws(() => OrderAggregate.create(id, 100, Number.NaN), RangeError);

      class RawEntity extends Entity<string, Record<string, never>> {
        static make(rawId: string): RawEntity {
          return new RawEntity(rawId, {});
        }
      }
      assert.throws(() => RawEntity.make(""), RangeError);
      assert.throws(() => RawEntity.make("  \t\n "), RangeError);
    });

    void it("deep-clones and freezes recorded domain events and manages peekEvents/pullEvents/clearEvents", () => {
      const id = createBrandedId("OrderId", "ord_99");
      const agg = OrderAggregate.create(id, 2500);
      assert.equal(agg.version, 1);

      const items = ["sku-1"];
      const meta = { nested: 10 };
      const bytes = new Uint8Array([4, 5, 6]);
      const nextVer = agg.place({
        eventId: "evt_1",
        eventType: "OrderPlaced",
        aggregateId: id,
        aggregateType: "Order",
        version: 2,
        occurredAtMs: 1_765_884_708_000,
        payload: { items, meta, bytes },
      });
      assert.equal(nextVer, 2);
      assert.equal(agg.version, 2);

      // Mutate original objects after recording
      items.push("mutated");
      meta.nested = 999;
      bytes[0] = 77;

      const peeked = agg.peekEvents();
      assert.equal(Object.isFrozen(peeked), true);
      assert.equal(peeked.length, 1);
      const evt = peeked[0];
      assert.ok(evt !== undefined);
      assert.equal(Object.isFrozen(evt), true);
      assert.equal(Object.isFrozen(evt.payload), true);
      assert.equal(Object.isFrozen(evt.payload.items), true);
      assert.equal(Object.isFrozen(evt.payload.meta), true);
      assert.deepEqual(evt.payload.items, ["sku-1"]);
      assert.equal(evt.payload.meta.nested, 10);
      assert.equal(evt.payload.bytes[0], 4);

      const pulled = agg.pullEvents();
      assert.equal(pulled.length, 1);
      assert.equal(agg.peekEvents().length, 0);

      agg.place({
        eventId: "evt_2",
        eventType: "OrderPlaced",
        aggregateId: id,
        aggregateType: "Order",
        version: 3,
        occurredAtMs: 1_765_884_709_000,
        payload: { items: ["sku-2"], meta: { nested: 20 }, bytes: new Uint8Array([1]) },
      });
      assert.equal(agg.peekEvents().length, 1);
      agg.clearEvents();
      assert.equal(agg.peekEvents().length, 0);
    });
  });

  void describe("UuidV7IdGenerator, DeterministicClock, and DeterministicIdGenerator", () => {
    void it("maintains strict monotonicity across 5,000+ same-ms calls and complies with RFC 9562 version/variant bits", () => {
      const clock = new DeterministicClock(1_765_884_708_000);
      const gen = new UuidV7IdGenerator(clock);
      const uuidV7Regex = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

      let prev = "";
      for (let i = 0; i < 5000; i += 1) {
        const current = gen.nextId();
        assert.match(current, uuidV7Regex);
        if (prev.length > 0) {
          assert.ok(prev < current, `Expected ${prev} < ${current} at index ${i}`);
        }
        prev = current;
      }
    });

    void it("handles clock rollback clamp vs throw, maxClockDriftMs, and rejects NaN/out-of-range clocks", () => {
      const clampClock = new DeterministicClock(1_765_884_708_500);
      const clampGen = new UuidV7IdGenerator(clampClock, { onClockRollback: "clamp" });
      const id1 = clampGen.nextId();
      clampClock.setNowMs(1_765_884_708_000);
      const id2 = clampGen.nextId();
      assert.ok(id1 < id2);

      const throwClock = new DeterministicClock(1_765_884_708_500);
      const throwGen = new UuidV7IdGenerator(throwClock, { onClockRollback: "throw" });
      throwGen.nextId();
      throwClock.setNowMs(1_765_884_708_400);
      assert.throws(() => throwGen.nextId(), RangeError);

      const driftClock = new DeterministicClock(1_765_884_708_500);
      const driftGen = new UuidV7IdGenerator(driftClock, { maxClockDriftMs: 50 });
      driftGen.nextId();
      driftClock.setNowMs(1_765_884_708_400);
      assert.throws(() => driftGen.nextId(), RangeError);

      const nanClock: ClockPort = {
        nowMs: () => Number.NaN,
        nowIso: () => "",
        monotonicMs: () => 0,
      };
      const nanGen = new UuidV7IdGenerator(nanClock);
      assert.throws(() => nanGen.nextId(), RangeError);
    });

    void it("validates DeterministicClock and DeterministicIdGenerator bounds and prefixes", () => {
      assert.throws(() => new DeterministicClock(Number.NaN), RangeError);
      assert.throws(() => new DeterministicClock(1000, -1), RangeError);

      const clock = new DeterministicClock(1_700_000_000_000, 10);
      assert.throws(() => {
        clock.advanceBy(-5);
      }, RangeError);
      assert.throws(() => {
        clock.advanceBy(Number.NaN);
      }, RangeError);
      assert.throws(() => {
        clock.setNowMs(Number.POSITIVE_INFINITY);
      }, RangeError);
      clock.advanceBy(250);
      assert.equal(clock.nowMs(), 1_700_000_000_250);
      assert.equal(clock.monotonicMs(), 260);

      assert.throws(() => new DeterministicIdGenerator(""), RangeError);
      assert.throws(() => new DeterministicIdGenerator("zzzz"), RangeError);
      assert.throws(() => new DeterministicIdGenerator("123456789"), RangeError);

      const detGen = new DeterministicIdGenerator("ab12");
      assert.equal(detGen.nextId(), "ab120000-0000-7000-8000-000000000001");
      assert.equal(detGen.nextId(), "ab120000-0000-7000-8000-000000000002");
      detGen.reset();
      assert.equal(detGen.nextId(), "ab120000-0000-7000-8000-000000000001");
    });
  });
});
