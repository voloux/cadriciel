import { randomUUID } from "node:crypto";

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
import type { ConformanceSuiteOptions } from "../types/conformance_suite_options.js";
import type { ConformanceSuiteResult } from "../types/conformance_suite_result.js";

export async function runBrokerConformanceSuite(
  broker: BrokerPort,
  options?: ConformanceSuiteOptions,
): Promise<ConformanceSuiteResult> {
  const cases: ConformanceCaseResult[] = [];
  const cleanup = options?.cleanup ?? true;
  const clock = options?.clock ?? new DeterministicClock();
  const ids = new DeterministicIdGenerator();
  const db = new InMemoryDatabaseAdapter();
  const ambient = new AmbientContextStore();
  const runNonce = randomUUID().slice(0, 8);
  const rawPrefix = options?.namespacePrefix?.trim();
  const prefix = rawPrefix !== undefined && rawPrefix.length > 0 ? rawPrefix : "conf";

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

  try {
    // 1. Outbox relay + trace propagation
    await runCase("outbox-trace-propagation", async () => {
      const eventsTopic = `${prefix}.events.${runNonce}`;
      const receivedHeaders: Array<Readonly<Record<string, string>>> = [];
      const unsub = broker.subscribe(eventsTopic, async (msg) => {
        await Promise.resolve();
        receivedHeaders.push(msg.headers);
        return ok(undefined);
      });

      try {
        const outbox = new TransactionalOutboxService({
          database: db,
          broker,
          ambientContext: ambient,
          clock,
          ids,
        });
        await ambient.run(
          {
            correlationId: `corr-broker-${runNonce}`,
            traceId: "11111111111111111111111111111111",
            spanId: "2222222222222222",
            tenantId: `tenant-a-${runNonce}`,
            tenantTier: "enterprise",
            actor: null,
            deadlineSignal: new AbortController().signal,
            deadlineAtMonotonicMs: clock.monotonicMs() + 5000,
            idempotencyKey: null,
            activeTransaction: null,
            isPublicRoute: false,
            recentWrites: new Map(),
            fencingTokens: new Map(),
          },
          async () => {
            await outbox.publish(eventsTopic, { amount: 42 });
          },
        );
      } finally {
        unsub();
      }

      const firstHeaders = receivedHeaders[0];
      const expectedCorr = `corr-broker-${runNonce}`;
      const expectedTenant = `tenant-a-${runNonce}`;
      const passed =
        receivedHeaders.length === 1 &&
        firstHeaders?.["x-correlation-id"] === expectedCorr &&
        firstHeaders["x-tenant-id"] === expectedTenant;
      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: `received=${receivedHeaders.length}, correlationId=${String(firstHeaders?.["x-correlation-id"])}, tenantId=${String(firstHeaders?.["x-tenant-id"])}`,
            }),
      };
    });

    // 2. Poison pill -> DLQ routing & replay
    await runCase("poison-pill-dlq-and-replay", async () => {
      const poisonTopic = `${prefix}.poison.${runNonce}`;
      const poisonId = `${prefix}-poison-${runNonce}`;
      const relayClock =
        clock instanceof DeterministicClock ? clock : new DeterministicClock(clock.nowMs());
      let failMode = true;
      let replayedCount = 0;
      const unsubPoison = broker.subscribe(poisonTopic, async () => {
        await Promise.resolve();
        if (failMode) {
          return err(transientFault("POISON_PILL", "Malformed event"));
        }
        replayedCount += 1;
        return ok(undefined);
      });

      let replayedOk = false;
      try {
        await db.appendOutboxMessages([
          {
            id: poisonId,
            topic: poisonTopic,
            kind: "event",
            payload: { bad: true },
            headers: {},
            attempts: 0,
            maxAttempts: 2,
            status: "pending",
            createdAtMs: relayClock.nowMs(),
          },
        ]);
        const relay = new OutboxRelayWorker({
          database: db,
          broker,
          clock: relayClock,
          baseBackoffMs: 1,
          maxBackoffMs: 1,
          jitterStrategy: "none",
        });
        await relay.relayOnce();
        relayClock.advanceBy(1000);
        const secondPass = await relay.relayOnce();
        const dlqBefore = await broker.getDlqMessages(poisonTopic);
        failMode = false;
        const replayed = await broker.replayDlq(poisonId);
        replayedOk = replayed.ok && replayed.value;

        const passed =
          secondPass.deadLettered === 1 &&
          dlqBefore.ok &&
          dlqBefore.value.length === 1 &&
          replayedOk &&
          replayedCount === 1;
        return {
          passed,
          ...(passed
            ? {}
            : {
                detail: `deadLettered=${secondPass.deadLettered}, dlqCount=${dlqBefore.ok ? dlqBefore.value.length : -1}, replayedOk=${String(replayedOk)}, replayedCount=${replayedCount}`,
              }),
        };
      } finally {
        unsubPoison();
        if (cleanup && !replayedOk) {
          await broker.replayDlq(poisonId).catch(() => undefined);
        }
      }
    });

    // 3. Inbox effectively-once deduplication delivered through broker
    await runCase("inbox-effectively-once-deduplication", async () => {
      const inboxTopic = `${prefix}.inbox.${runNonce}`;
      const dupMessageId = `${prefix}-dup-${runNonce}`;
      const inbox = new InboxDeduplicator({ clock });
      let deliveredCount = 0;
      let sideEffects = 0;
      let deduplicatedCount = 0;

      const unsubInbox = broker.subscribe(inboxTopic, async (msg) => {
        deliveredCount += 1;
        const processed = await inbox.processOnce(msg.id, async () => {
          await Promise.resolve();
          sideEffects += 1;
          return ok("ok");
        });
        if (!processed.ok) {
          return err(processed.error);
        }
        if (processed.value.deduplicated) {
          deduplicatedCount += 1;
        }
        return ok(undefined);
      });

      let pub1Ok = false;
      let pub2Ok = false;
      try {
        const message = {
          id: dupMessageId,
          topic: inboxTopic,
          kind: "event" as const,
          payload: { orderId: `ord-${runNonce}` },
          headers: { "x-correlation-id": `corr-inbox-${runNonce}` },
          attempts: 1,
          maxAttempts: 3,
          status: "pending" as const,
          createdAtMs: clock.nowMs(),
        };
        const pub1 = await broker.publish(message);
        const pub2 = await broker.publish(message);
        pub1Ok = pub1.ok;
        pub2Ok = pub2.ok;
      } finally {
        unsubInbox();
      }

      const passed =
        pub1Ok && pub2Ok && deliveredCount === 2 && sideEffects === 1 && deduplicatedCount === 1;
      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: `pub1Ok=${String(pub1Ok)}, pub2Ok=${String(pub2Ok)}, deliveredCount=${deliveredCount}, sideEffects=${sideEffects}, deduplicatedCount=${deduplicatedCount}`,
            }),
      };
    });
  } finally {
    await db.dispose().catch(() => undefined);
  }

  return { suite: "broker-conformance", passed: cases.every((item) => item.passed), cases };
}
