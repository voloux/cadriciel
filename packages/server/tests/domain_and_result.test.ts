import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AggregateRoot,
  authorizationFault,
  BoundaryContainmentRunner,
  createBrandedId,
  DeterministicClock,
  DeterministicIdGenerator,
  domainConflict,
  Entity,
  err,
  internalFault,
  isErr,
  isOk,
  isPlatformFault,
  ok,
  SchemaRedactor,
  transientFault,
  UuidV7IdGenerator,
  validationFault,
  ValueObject,
} from "../dist/index.js";

import type { DomainEvent, EntityId, Result } from "../dist/index.js";

type AccountId = EntityId<"AccountId">;

class Money extends ValueObject<{ readonly cents: number; readonly currency: string }> {
  private constructor(cents: number, currency: string) {
    super({ cents, currency });
  }

  static create(cents: number, currency: string): Result<Money, "NegativeMoney"> {
    if (cents < 0) {
      return err("NegativeMoney");
    }
    return ok(new Money(cents, currency));
  }

  get cents(): number {
    return this.props.cents;
  }
}

class LedgerAccount extends AggregateRoot<
  AccountId,
  { readonly owner: string; readonly balanceCents: number }
> {
  private constructor(id: AccountId, owner: string, balanceCents: number) {
    super(id, { owner, balanceCents });
  }

  static open(id: AccountId, owner: string, nowMs: number, eventId: string): LedgerAccount {
    const account = new LedgerAccount(id, owner, 0);
    const event: DomainEvent<"AccountOpened", { readonly owner: string }> = {
      eventId,
      eventType: "AccountOpened",
      aggregateId: id,
      aggregateType: "LedgerAccount",
      occurredAtMs: nowMs,
      version: account.version,
      payload: { owner },
    };
    account.recordEvent(event);
    return account;
  }
}

class SampleEntity extends Entity<AccountId, { readonly label: string }> {
  constructor(id: AccountId, label: string) {
    super(id, { label });
  }
}

void describe("Domain Modeling Primitives and Result Pipeline (Sections 3.2 & 3.3)", () => {
  void it("enforces ValueObject deep immutability, structural equality, and Entity identity equality", () => {
    const m1 = Money.create(500, "USD");
    const m2 = Money.create(500, "USD");
    const neg = Money.create(-1, "USD");
    assert.equal(m1.ok, true);
    assert.equal(m2.ok, true);
    assert.equal(neg.ok, false);
    assert.equal(m1.value.equals(m2.value), true);
    assert.equal(Object.isFrozen(m1.value.toProps()), true);

    const idA = createBrandedId("AccountId", "acct-1");
    const idB = createBrandedId("AccountId", "acct-2");
    const e1 = new SampleEntity(idA, "first");
    const e2 = new SampleEntity(idA, "second");
    const e3 = new SampleEntity(idB, "first");
    assert.equal(e1.equals(e2), true);
    assert.equal(e1.equals(e3), false);
  });

  void it("buffers AggregateRoot domain events without I/O and generates time-sortable UUIDv7s", () => {
    const clock = new DeterministicClock(1_765_884_708_000);
    const uuidGen = new UuidV7IdGenerator(clock);
    const id1 = uuidGen.nextId();
    clock.advanceBy(10);
    const id2 = uuidGen.nextId();
    assert.ok(id2 > id1, `Expected UUIDv7 monotonic sort order: ${id1} < ${id2}`);

    const detIds = new DeterministicIdGenerator();
    const acct = LedgerAccount.open(
      createBrandedId("AccountId", detIds.nextId()),
      "Ada",
      clock.nowMs(),
      detIds.nextId(),
    );
    assert.equal(acct.peekEvents().length, 1);
    acct.clearEvents();
    assert.equal(acct.peekEvents().length, 0);
  });

  void it("classifies all five canonical faults and contains unhandled exceptions with PII redaction", async () => {
    const faults = [
      validationFault([{ path: "email", code: "invalid", message: "Invalid email" }]),
      authorizationFault("FORBIDDEN", "Access denied"),
      domainConflict("InsufficientFunds"),
      transientFault("DB_TIMEOUT", "Timed out", 250),
      internalFault("corr-99"),
    ];
    assert.deepEqual(
      faults.map((f) => f.faultClass),
      [
        "ValidationFault",
        "AuthorizationFault",
        "DomainConflict",
        "TransientInfrastructureFault",
        "InternalFault",
      ],
    );
    assert.equal(
      faults.every((f) => isPlatformFault(f)),
      true,
    );
    assert.equal(isOk(ok(1)), true);
    assert.equal(isErr(err("boom")), true);

    let capturedRedacted = "";
    const contained = await BoundaryContainmentRunner.run<string, never>(
      {
        layer: "service",
        operation: "chargeCard",
        correlationId: "corr-safe-1",
        redactMessage: SchemaRedactor.redactFreeformString,
        onUnhandledException: (details) => {
          capturedRedacted = details.redactedMessage;
        },
      },
      async () => {
        await Promise.resolve();
        throw new Error(
          "Driver crash with IBAN DE89370400440532013000 and Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiIxMjM0NTY3OCJ9.c2lnbmF0dXJlMTIzNDU",
        );
      },
    );

    if (contained.ok) {
      assert.fail("Expected unhandled exception to be contained into an Err");
    }
    assert.equal(contained.error.faultClass, "InternalFault");
    assert.equal(contained.error.correlationId, "corr-safe-1");
    assert.equal(contained.error.message.includes("DE89370400440532013000"), false);
    assert.equal(capturedRedacted.includes("DE89370400440532013000"), false);
    assert.equal(capturedRedacted.includes("[REDACTED:PII]"), true);
    assert.equal(capturedRedacted.includes("[REDACTED:SECRET]"), true);
  });
});
