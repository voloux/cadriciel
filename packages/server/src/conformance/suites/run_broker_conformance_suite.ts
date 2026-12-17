import { InMemoryDatabaseAdapter } from "../../database-cache/index.js";
import { DeterministicClock, DeterministicIdGenerator } from "../../domain/index.js";
import { AmbientContextStore } from "../../execution-context/index.js";
import { err, ok, transientFault } from "../../result-pipeline/index.js";
import {
  InboxDeduplicator,
  OutboxRelayWorker,
  TransactionalOutboxService,
} from "../../service/index.js";

import type { BrokerPort } from "../../ports/index.js";
import type { ConformanceCaseResult } from "../types/conformance_case_result.js";
import type { ConformanceSuiteResult } from "../types/conformance_suite_result.js";

export async function runBrokerConformanceSuite(
  broker: BrokerPort,
): Promise<ConformanceSuiteResult> {
  const cases: ConformanceCaseResult[] = [];
  const clock = new DeterministicClock();
  const ids = new DeterministicIdGenerator();
  const db = new InMemoryDatabaseAdapter();
  const ambient = new AmbientContextStore();

  // 1. Outbox relay + trace propagation
  const receivedHeaders: Array<Readonly<Record<string, string>>> = [];
  const unsub = broker.subscribe("conf.events", async (msg) => {
    await Promise.resolve();
    receivedHeaders.push(msg.headers);
    return ok(undefined);
  });

  const outbox = new TransactionalOutboxService({
    database: db,
    broker,
    ambientContext: ambient,
    clock,
    ids,
  });
  await ambient.run(
    {
      correlationId: "corr-broker-1",
      traceId: "11111111111111111111111111111111",
      spanId: "2222222222222222",
      tenantId: "tenant-a",
      tenantTier: "enterprise",
      actor: null,
      deadlineSignal: new AbortController().signal,
      deadlineAtMonotonicMs: 50_000,
      idempotencyKey: null,
      activeTransaction: null,
      isPublicRoute: false,
      recentWrites: new Map(),
      fencingTokens: new Map(),
    },
    async () => {
      await outbox.publish("conf.events", { amount: 42 });
    },
  );
  unsub();
  const firstHeaders = receivedHeaders[0];
  cases.push({
    name: "outbox-trace-propagation",
    passed:
      receivedHeaders.length === 1 &&
      firstHeaders?.["x-correlation-id"] === "corr-broker-1" &&
      firstHeaders["x-tenant-id"] === "tenant-a",
  });

  // 2. Poison pill -> DLQ routing & replay
  let failMode = true;
  let replayedCount = 0;
  const unsubPoison = broker.subscribe("conf.poison", async () => {
    await Promise.resolve();
    if (failMode) {
      return err(transientFault("POISON_PILL", "Malformed event"));
    }
    replayedCount += 1;
    return ok(undefined);
  });
  await db.appendOutboxMessages([
    {
      id: "poison-1",
      topic: "conf.poison",
      kind: "event",
      payload: { bad: true },
      headers: {},
      attempts: 0,
      maxAttempts: 2,
      status: "pending",
      createdAtMs: clock.nowMs(),
    },
  ]);
  const relay = new OutboxRelayWorker({ database: db, broker, clock, baseBackoffMs: 1 });
  await relay.relayOnce();
  clock.advanceBy(1000);
  const secondPass = await relay.relayOnce();
  const dlqBefore = await broker.getDlqMessages("conf.poison");
  failMode = false;
  const replayed = await broker.replayDlq("poison-1");
  unsubPoison();
  cases.push({
    name: "poison-pill-dlq-and-replay",
    passed:
      secondPass.deadLettered === 1 &&
      dlqBefore.ok &&
      dlqBefore.value.length === 1 &&
      replayed.ok &&
      replayed.value &&
      replayedCount === 1,
  });

  // 3. Inbox deduplication
  const inbox = new InboxDeduplicator();
  let sideEffects = 0;
  const first = await inbox.processOnce("evt-dup-1", async () => {
    await Promise.resolve();
    sideEffects += 1;
    return ok("ok");
  });
  const duplicate = await inbox.processOnce("evt-dup-1", async () => {
    await Promise.resolve();
    sideEffects += 1;
    return ok("ok");
  });
  cases.push({
    name: "inbox-effectively-once-deduplication",
    passed:
      first.ok &&
      !first.value.deduplicated &&
      duplicate.ok &&
      duplicate.value.deduplicated &&
      sideEffects === 1,
  });

  return { suite: "broker-conformance", passed: cases.every((item) => item.passed), cases };
}
