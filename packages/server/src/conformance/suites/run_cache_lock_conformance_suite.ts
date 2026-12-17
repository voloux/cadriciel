import { SystemClock } from "../../domain/index.js";
import { AmbientContextStore } from "../../execution-context/index.js";
import { MultiTierCacheCoordinator } from "../../persistence/index.js";

import type { KeyValueCachePort, LockPort } from "../../ports/index.js";
import type { ConformanceCaseResult } from "../types/conformance_case_result.js";
import type { ConformanceSuiteResult } from "../types/conformance_suite_result.js";

export async function runCacheLockConformanceSuite(
  cache: KeyValueCachePort,
  lock: LockPort,
): Promise<ConformanceSuiteResult> {
  const cases: ConformanceCaseResult[] = [];
  const clock = new SystemClock();
  const ambient = new AmbientContextStore();

  // 1. Singleflight >= 99% collapse on 1000 concurrent misses
  const coordinator = new MultiTierCacheCoordinator({
    policy: { mode: "cache-aside", ttlMs: 10_000, ttlJitterPercent: 10 },
    clock,
    ambientContext: ambient,
    l2: cache,
  });
  let dbCalls = 0;
  const callers = Array.from({ length: 1000 }, async () =>
    coordinator.getOrLoad("hot:key:1", async () => {
      dbCalls += 1;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 10);
      });
      return { hot: true };
    }),
  );
  const results = await Promise.all(callers);
  const collapseRatio = (1000 - dbCalls) / 1000;
  cases.push({
    name: "singleflight-1000-collapse",
    passed: dbCalls === 1 && collapseRatio >= 0.99 && results.every((r) => r.hot),
    detail: `dbCalls=${dbCalls}, collapseRatio=${(collapseRatio * 100).toFixed(2)}%`,
  });

  // 2. TTL Jitter stays within +/- 10%
  const samples = Array.from({ length: 50 }, () => coordinator.computeJitteredTtlMs(10_000));
  const withinBounds = samples.every((val) => val >= 9000 && val <= 11_000);
  const hasVariance = new Set(samples).size > 1;
  cases.push({ name: "ttl-jitter-bounds", passed: withinBounds && hasVariance });

  // 3. Distributed lock mutual exclusion, renewal & monotonic fencing token
  const lock1 = await lock.acquire("res:payout:1", { ownerId: "worker-a", ttlMs: 2000 });
  const contention = await lock.acquire("res:payout:1", { ownerId: "worker-b", ttlMs: 2000 });
  const renewed = lock1.ok && lock1.value !== null ? await lock1.value.renew(2000) : null;
  const token1 = lock1.ok && lock1.value !== null ? lock1.value.fencingToken : 0;
  if (lock1.ok && lock1.value !== null) {
    await lock1.value.release();
  }
  const lock2 = await lock.acquire("res:payout:1", { ownerId: "worker-b", ttlMs: 2000 });
  const token2 = lock2.ok && lock2.value !== null ? lock2.value.fencingToken : 0;
  if (lock2.ok && lock2.value !== null) {
    await lock2.value.release();
  }
  cases.push({
    name: "distributed-lock-and-fencing",
    passed:
      lock1.ok &&
      lock1.value !== null &&
      contention.ok &&
      contention.value === null &&
      renewed !== null &&
      renewed.ok &&
      renewed.value &&
      token2 > token1,
  });

  return { suite: "cache-lock-conformance", passed: cases.every((item) => item.passed), cases };
}
