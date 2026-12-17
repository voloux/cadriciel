import { randomUUID } from "node:crypto";

import { SystemClock } from "../../domain/index.js";
import { AmbientContextStore } from "../../execution-context/index.js";
import { MultiTierCacheCoordinator } from "../../persistence/index.js";

import type { KeyValueCachePort, LockHandle, LockPort } from "../../ports/index.js";
import type { ConformanceCaseResult } from "../types/conformance_case_result.js";
import type { ConformanceSuiteOptions } from "../types/conformance_suite_options.js";
import type { ConformanceSuiteResult } from "../types/conformance_suite_result.js";

export async function runCacheLockConformanceSuite(
  cache: KeyValueCachePort,
  lock: LockPort,
  options?: ConformanceSuiteOptions,
): Promise<ConformanceSuiteResult> {
  const cases: ConformanceCaseResult[] = [];
  const cleanup = options?.cleanup ?? true;
  const clock = options?.clock ?? new SystemClock();
  const ambient = new AmbientContextStore();
  const runNonce = randomUUID().slice(0, 8);
  const rawPrefix = options?.namespacePrefix?.trim();
  const prefix = rawPrefix !== undefined && rawPrefix.length > 0 ? rawPrefix : "conf";
  const createdKeys: string[] = [];

  // Seeded LCG PRNG for deterministic jitter sampling
  let prngState = Math.abs(Math.floor(options?.seed ?? 1_592_642_254)) % 4_294_967_296;
  const nextRandom = (): number => {
    prngState = (prngState * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return prngState / 4_294_967_296;
  };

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

  const coordinator = new MultiTierCacheCoordinator({
    policy: { mode: "cache-aside", ttlMs: 10_000, ttlJitterPercent: 10 },
    clock,
    ambientContext: ambient,
    l2: cache,
    randomProvider: nextRandom,
  });

  try {
    // 1. Singleflight >= 99% collapse on 1000 concurrent misses (deterministic barrier, no setTimeout)
    await runCase("singleflight-1000-collapse", async () => {
      const hotKey = `${prefix}:hot:key:${runNonce}`;
      createdKeys.push(hotKey);
      let releaseLoader: (() => void) | undefined;
      const loaderGate = new Promise<void>((resolve) => {
        releaseLoader = resolve;
      });

      let dbCalls = 0;
      const callers = Array.from({ length: 1000 }, async () =>
        coordinator.getOrLoad(hotKey, async () => {
          dbCalls += 1;
          await loaderGate;
          return { hot: true };
        }),
      );
      await Promise.resolve();
      await Promise.resolve();
      releaseLoader?.();

      const results = await Promise.all(callers);
      const collapseRatio = (1000 - dbCalls) / 1000;
      const passed = dbCalls === 1 && collapseRatio >= 0.99 && results.every((r) => r.hot);
      return {
        passed,
        detail: `dbCalls=${dbCalls}, collapseRatio=${(collapseRatio * 100).toFixed(2)}%`,
      };
    });

    // 2. TTL Jitter stays within +/- 10%
    await runCase("ttl-jitter-bounds", async () => {
      await Promise.resolve();
      const samples = Array.from({ length: 50 }, () => coordinator.computeJitteredTtlMs(10_000));
      const minVal = Math.min(...samples);
      const maxVal = Math.max(...samples);
      const uniqueCount = new Set(samples).size;
      const withinBounds = samples.every((val) => val >= 9000 && val <= 11_000);
      const hasVariance = uniqueCount > 1;
      const passed = withinBounds && hasVariance;
      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: `withinBounds=${String(withinBounds)} (min=${minVal}, max=${maxVal}), uniqueSamples=${uniqueCount}`,
            }),
      };
    });

    // 3. Distributed lock mutual exclusion, renewal & monotonic fencing token
    await runCase("distributed-lock-and-fencing", async () => {
      const lockKey = `${prefix}:res:payout:${runNonce}`;
      let handle1: LockHandle | null = null;
      let handle2: LockHandle | null = null;
      try {
        const lock1 = await lock.acquire(lockKey, { ownerId: "worker-a", ttlMs: 2000 });
        if (lock1.ok && lock1.value !== null) {
          handle1 = lock1.value;
        }
        const contention = await lock.acquire(lockKey, { ownerId: "worker-b", ttlMs: 2000 });
        const renewed = handle1 !== null ? await handle1.renew(2000) : null;
        const token1 = handle1 !== null ? handle1.fencingToken : 0;
        if (handle1 !== null) {
          await handle1.release();
          handle1 = null;
        }
        const lock2 = await lock.acquire(lockKey, { ownerId: "worker-b", ttlMs: 2000 });
        if (lock2.ok && lock2.value !== null) {
          handle2 = lock2.value;
        }
        const token2 = handle2 !== null ? handle2.fencingToken : 0;
        if (handle2 !== null) {
          await handle2.release();
          handle2 = null;
        }

        const passed =
          lock1.ok &&
          lock1.value !== null &&
          contention.ok &&
          contention.value === null &&
          renewed !== null &&
          renewed.ok &&
          renewed.value &&
          token2 > token1;

        return {
          passed,
          ...(passed
            ? {}
            : {
                detail: `lock1Ok=${String(lock1.ok && lock1.value !== null)}, contentionBlocked=${String(contention.ok && contention.value === null)}, renewedOk=${String(renewed?.ok === true && renewed.value)}, token1=${token1}, token2=${token2}`,
              }),
        };
      } finally {
        if (handle1 !== null) {
          await handle1.release().catch(() => undefined);
        }
        if (handle2 !== null) {
          await handle2.release().catch(() => undefined);
        }
      }
    });
  } finally {
    if (cleanup) {
      await Promise.allSettled(createdKeys.map(async (key) => cache.delete(key)));
    }
  }

  return { suite: "cache-lock-conformance", passed: cases.every((item) => item.passed), cases };
}
