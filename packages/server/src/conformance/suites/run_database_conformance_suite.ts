import { AmbientContextStore } from "../../execution-context/index.js";
import { err, ok } from "../../result-pipeline/index.js";
import { UnitOfWorkRunner } from "../../service/index.js";

import type { RelationalStorePort, TransactionPort } from "../../ports/index.js";
import type { ConformanceCaseResult } from "../types/conformance_case_result.js";
import type { ConformanceSuiteResult } from "../types/conformance_suite_result.js";

export async function runDatabaseConformanceSuite(
  adapter: RelationalStorePort & TransactionPort,
): Promise<ConformanceSuiteResult> {
  const cases: ConformanceCaseResult[] = [];
  const ambient = new AmbientContextStore();
  const uow = new UnitOfWorkRunner({
    transactionPort: adapter,
    database: adapter,
    ambientContext: ambient,
  });

  // 1. ACID Rollback
  const rollbackOutcome = await uow.run(async () => {
    await adapter.insert("conf_items", { id: "rb-1", tenantId: "t1", amount: 100 });
    return err("FORCE_ROLLBACK" as const);
  });
  const afterRollback = await adapter.findById("conf_items", "rb-1", { tenantId: "t1" });
  cases.push({
    name: "acid-rollback",
    passed: !rollbackOutcome.ok && afterRollback.ok && afterRollback.value === null,
  });

  // 2. Savepoint rollback keeps outer work
  const spOutcome = await uow.run(async () => {
    await adapter.insert("conf_items", { id: "sp-outer", tenantId: "t1", amount: 50 });
    await uow.run(async () => {
      await adapter.insert("conf_items", { id: "sp-inner", tenantId: "t1", amount: 25 });
      return err("INNER_FAIL" as const);
    });
    return ok("done");
  });
  const outerRow = await adapter.findById("conf_items", "sp-outer", { tenantId: "t1" });
  const innerRow = await adapter.findById("conf_items", "sp-inner", { tenantId: "t1" });
  cases.push({
    name: "savepoint-partial-rollback",
    passed:
      spOutcome.ok &&
      outerRow.ok &&
      outerRow.value !== null &&
      innerRow.ok &&
      innerRow.value === null,
  });

  // 3. Tenant isolation
  const crossTenant = await adapter.findById("conf_items", "sp-outer", { tenantId: "t2" });
  cases.push({ name: "tenant-isolation", passed: crossTenant.ok && crossTenant.value === null });

  // 4. Optimistic concurrency conflict
  const conflict = await adapter.update(
    "conf_items",
    "sp-outer",
    { amount: 99 },
    { tenantId: "t1", expectedVersion: 999 },
  );
  cases.push({
    name: "optimistic-concurrency",
    passed: !conflict.ok && conflict.error.code === "CONCURRENCY_CONFLICT",
  });

  // 5. Monotonic fencing token enforcement
  const firstFence = await adapter.update(
    "conf_items",
    "sp-outer",
    { amount: 60 },
    { tenantId: "t1", fencingKey: "acct-1", fencingToken: 5 },
  );
  const staleFence = await adapter.update(
    "conf_items",
    "sp-outer",
    { amount: 70 },
    { tenantId: "t1", fencingKey: "acct-1", fencingToken: 4 },
  );
  cases.push({
    name: "fencing-token-monotonicity",
    passed: firstFence.ok && !staleFence.ok && staleFence.error.code === "STALE_FENCING_TOKEN",
  });

  // 6. AbortSignal cancellation
  const aborted = new AbortController();
  aborted.abort();
  const abortedQuery = await adapter.findById("conf_items", "sp-outer", {
    tenantId: "t1",
    signal: aborted.signal,
  });
  cases.push({
    name: "abort-signal-cancellation",
    passed: !abortedQuery.ok && abortedQuery.error.code === "QUERY_ABORTED",
  });

  return { suite: "database-conformance", passed: cases.every((item) => item.passed), cases };
}
