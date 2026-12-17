import { randomUUID } from "node:crypto";

import { AmbientContextStore } from "../../execution-context/index.js";
import { err, ok } from "../../result-pipeline/index.js";
import { UnitOfWorkRunner } from "../../service/index.js";

import type { RelationalStorePort, TransactionPort } from "../../ports/index.js";
import type { ConformanceCaseResult } from "../types/conformance_case_result.js";
import type { ConformanceSuiteOptions } from "../types/conformance_suite_options.js";
import type { ConformanceSuiteResult } from "../types/conformance_suite_result.js";

export async function runDatabaseConformanceSuite(
  adapter: RelationalStorePort & TransactionPort,
  options?: ConformanceSuiteOptions,
): Promise<ConformanceSuiteResult> {
  const cases: ConformanceCaseResult[] = [];
  const cleanup = options?.cleanup ?? true;
  const runNonce = randomUUID().slice(0, 8);
  const rawPrefix = options?.namespacePrefix?.trim();
  const prefix = rawPrefix !== undefined && rawPrefix.length > 0 ? rawPrefix : "conf";
  const collection = `${prefix}_items`;
  const tenantA = `${prefix}-t1-${runNonce}`;
  const tenantB = `${prefix}-t2-${runNonce}`;
  const createdIds: Array<{ readonly id: string; readonly tenantId: string }> = [];

  const shouldRun = (caseName: string): boolean => {
    if (options?.filter === undefined) {
      return true;
    }
    if (typeof options.filter === "function") {
      return options.filter(caseName);
    }
    return options.filter.includes(caseName);
  };

  const trackRow = (id: string, tenantId: string): void => {
    createdIds.push({ id, tenantId });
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

  const ambient = new AmbientContextStore();
  const uow = new UnitOfWorkRunner({
    transactionPort: adapter,
    database: adapter,
    ambientContext: ambient,
  });

  const spOuterId = `${prefix}-sp-outer-${runNonce}`;
  let sharedFixtureReady = false;

  const ensureSharedFixture = async (): Promise<boolean> => {
    if (sharedFixtureReady) {
      return true;
    }
    const inserted = await adapter.insert(collection, {
      id: spOuterId,
      tenantId: tenantA,
      amount: 50,
    });
    if (inserted.ok) {
      trackRow(spOuterId, tenantA);
      sharedFixtureReady = true;
      return true;
    }
    return false;
  };

  try {
    // 1. ACID Rollback
    await runCase("acid-rollback", async () => {
      const rbId = `${prefix}-rb-1-${runNonce}`;
      trackRow(rbId, tenantA);
      const rollbackOutcome = await uow.run(async () => {
        await adapter.insert(collection, { id: rbId, tenantId: tenantA, amount: 100 });
        return err("FORCE_ROLLBACK" as const);
      });
      const afterRollback = await adapter.findById(collection, rbId, { tenantId: tenantA });
      const passed = !rollbackOutcome.ok && afterRollback.ok && afterRollback.value === null;
      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: `Expected rollback failure and null row; rollbackOk=${String(rollbackOutcome.ok)}, afterRollbackOk=${String(afterRollback.ok)}, rowFound=${String(afterRollback.ok && afterRollback.value !== null)}`,
            }),
      };
    });

    // 2. Savepoint rollback keeps outer work
    await runCase("savepoint-partial-rollback", async () => {
      const spInnerId = `${prefix}-sp-inner-${runNonce}`;
      trackRow(spOuterId, tenantA);
      trackRow(spInnerId, tenantA);
      const spOutcome = await uow.run(async () => {
        await adapter.insert(collection, { id: spOuterId, tenantId: tenantA, amount: 50 });
        await uow.run(async () => {
          await adapter.insert(collection, { id: spInnerId, tenantId: tenantA, amount: 25 });
          return err("INNER_FAIL" as const);
        });
        return ok("done");
      });
      const outerRow = await adapter.findById(collection, spOuterId, { tenantId: tenantA });
      const innerRow = await adapter.findById(collection, spInnerId, { tenantId: tenantA });
      if (outerRow.ok && outerRow.value !== null) {
        sharedFixtureReady = true;
      }
      const passed =
        spOutcome.ok &&
        outerRow.ok &&
        outerRow.value !== null &&
        innerRow.ok &&
        innerRow.value === null;
      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: `spOutcomeOk=${String(spOutcome.ok)}, outerPresent=${String(outerRow.ok && outerRow.value !== null)}, innerPresent=${String(innerRow.ok && innerRow.value !== null)}`,
            }),
      };
    });

    // 3. Tenant isolation
    await runCase("tenant-isolation", async () => {
      const fixtureOk = await ensureSharedFixture();
      if (!fixtureOk) {
        return { passed: false, detail: `Failed to seed fixture row "${spOuterId}".` };
      }
      const crossTenant = await adapter.findById(collection, spOuterId, { tenantId: tenantB });
      const passed = crossTenant.ok && crossTenant.value === null;
      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: crossTenant.ok
                ? `Cross-tenant read leaked row for tenant "${tenantB}".`
                : `Cross-tenant read returned error: ${crossTenant.error.code} (${crossTenant.error.message})`,
            }),
      };
    });

    // 4. Optimistic concurrency conflict
    await runCase("optimistic-concurrency", async () => {
      const fixtureOk = await ensureSharedFixture();
      if (!fixtureOk) {
        return { passed: false, detail: `Failed to seed fixture row "${spOuterId}".` };
      }
      const conflict = await adapter.update(
        collection,
        spOuterId,
        { amount: 99 },
        { tenantId: tenantA, expectedVersion: 999 },
      );
      const passed = !conflict.ok && conflict.error.code === "CONCURRENCY_CONFLICT";
      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: conflict.ok
                ? "Expected CONCURRENCY_CONFLICT for mismatched expectedVersion=999, but update succeeded."
                : `Expected CONCURRENCY_CONFLICT, received ${conflict.error.code}: ${conflict.error.message}`,
            }),
      };
    });

    // 5. Monotonic fencing token enforcement
    await runCase("fencing-token-monotonicity", async () => {
      const fixtureOk = await ensureSharedFixture();
      if (!fixtureOk) {
        return { passed: false, detail: `Failed to seed fixture row "${spOuterId}".` };
      }
      const fencingKey = `${prefix}:acct:${runNonce}`;
      const firstFence = await adapter.update(
        collection,
        spOuterId,
        { amount: 60 },
        { tenantId: tenantA, fencingKey, fencingToken: 5 },
      );
      const staleFence = await adapter.update(
        collection,
        spOuterId,
        { amount: 70 },
        { tenantId: tenantA, fencingKey, fencingToken: 4 },
      );
      const passed =
        firstFence.ok && !staleFence.ok && staleFence.error.code === "STALE_FENCING_TOKEN";
      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: `firstFenceOk=${String(firstFence.ok)}${firstFence.ok ? "" : ` (${firstFence.error.code})`}, staleFenceOk=${String(staleFence.ok)}${staleFence.ok ? "" : ` (${staleFence.error.code})`}`,
            }),
      };
    });

    // 6. AbortSignal cancellation
    await runCase("abort-signal-cancellation", async () => {
      const aborted = new AbortController();
      aborted.abort();
      const abortedQuery = await adapter.findById(collection, spOuterId, {
        tenantId: tenantA,
        signal: aborted.signal,
      });
      const passed = !abortedQuery.ok && abortedQuery.error.code === "QUERY_ABORTED";
      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: abortedQuery.ok
                ? "Expected QUERY_ABORTED for pre-aborted AbortSignal, but query succeeded."
                : `Expected QUERY_ABORTED, received ${abortedQuery.error.code}: ${abortedQuery.error.message}`,
            }),
      };
    });
  } finally {
    if (cleanup) {
      await Promise.allSettled(
        createdIds.map(async (item) =>
          adapter.hardDelete(collection, item.id, { tenantId: item.tenantId }),
        ),
      );
    }
  }

  return { suite: "database-conformance", passed: cases.every((item) => item.passed), cases };
}
