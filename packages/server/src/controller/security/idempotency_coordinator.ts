import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";

import {
  domainConflict,
  err,
  ok,
  transientFault,
  validationFault,
} from "../../result-pipeline/index.js";

import type { ContractIdempotencyPolicy } from "../../api-contract/index.js";
import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { KeyValueCachePort, LockPort, TransportResponse } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { IdempotencyRecord } from "../types/idempotency_record.js";

export class IdempotencyCoordinator {
  static readonly #DEFAULT_MAX_KEY_LENGTH = 256;
  static readonly #DEFAULT_LOCK_TTL_MS = 30_000;
  static readonly #DEFAULT_COMPLETED_TTL_MS = 86_400_000;

  readonly #cache?: KeyValueCachePort;
  readonly #lockPort?: LockPort;
  readonly #clock: ClockPort;
  readonly #ids: IdGeneratorPort;
  readonly #scopeByActor: boolean;
  readonly #maxKeyLength: number;
  readonly #lockTtlMs: number;
  readonly #inFlightTtlMs: number;
  readonly #shouldCacheStatus: (statusCode: number) => boolean;
  readonly #failClosedOnCacheError: boolean;

  constructor(options: {
    readonly cache?: KeyValueCachePort;
    readonly lockPort?: LockPort;
    readonly clock: ClockPort;
    readonly ids: IdGeneratorPort;
    readonly scopeByActor?: boolean;
    readonly maxKeyLength?: number;
    readonly lockTtlMs?: number;
    readonly inFlightTtlMs?: number;
    readonly shouldCacheStatus?: (statusCode: number) => boolean;
    readonly failClosedOnCacheError?: boolean;
  }) {
    if (options.cache !== undefined) {
      this.#cache = options.cache;
    }
    if (options.lockPort !== undefined) {
      this.#lockPort = options.lockPort;
    }
    this.#clock = options.clock;
    this.#ids = options.ids;
    this.#scopeByActor = options.scopeByActor ?? true;
    this.#maxKeyLength =
      options.maxKeyLength !== undefined &&
      Number.isFinite(options.maxKeyLength) &&
      options.maxKeyLength > 0
        ? Math.floor(options.maxKeyLength)
        : IdempotencyCoordinator.#DEFAULT_MAX_KEY_LENGTH;
    this.#lockTtlMs =
      options.lockTtlMs !== undefined && Number.isFinite(options.lockTtlMs) && options.lockTtlMs > 0
        ? Math.floor(options.lockTtlMs)
        : IdempotencyCoordinator.#DEFAULT_LOCK_TTL_MS;
    this.#inFlightTtlMs =
      options.inFlightTtlMs !== undefined &&
      Number.isFinite(options.inFlightTtlMs) &&
      options.inFlightTtlMs > 0
        ? Math.floor(options.inFlightTtlMs)
        : this.#lockTtlMs;
    this.#shouldCacheStatus =
      options.shouldCacheStatus ??
      ((statusCode) => statusCode < 500 && statusCode !== 429 && statusCode !== 408);
    this.#failClosedOnCacheError = options.failClosedOnCacheError ?? false;
  }

  async execute(input: {
    readonly routeKey: string;
    readonly policy: ContractIdempotencyPolicy | undefined;
    readonly idempotencyKey: string | undefined;
    readonly tenantId: string | null;
    readonly actorId?: string | null;
    readonly method?: string;
    readonly path?: string;
    readonly signal?: AbortSignal;
    readonly responseHeaders?: Readonly<Record<string, string>>;
    readonly validatedInput: unknown;
    readonly runHandler: () => Promise<TransportResponse>;
  }): Promise<Result<TransportResponse, PlatformFault>> {
    if (input.policy === undefined || !input.policy.required) {
      return ok(await input.runHandler());
    }
    if (input.idempotencyKey === undefined || input.idempotencyKey.trim().length === 0) {
      return err(
        validationFault(
          [
            {
              path: "headers.idempotency-key",
              code: "MISSING_IDEMPOTENCY_KEY",
              message: "Idempotency-Key header is required for this mutating operation.",
            },
          ],
          "Missing required Idempotency-Key header.",
        ),
      );
    }

    const rawKey = input.idempotencyKey;
    const normalizedKey = rawKey.trim();
    if (
      IdempotencyCoordinator.#hasControlChars(rawKey) ||
      normalizedKey.length > this.#maxKeyLength
    ) {
      return err(
        validationFault(
          [
            {
              path: "headers.idempotency-key",
              code: "INVALID_IDEMPOTENCY_KEY",
              message: `Idempotency-Key must be at most ${this.#maxKeyLength} characters and contain no control characters.`,
            },
          ],
          "Invalid Idempotency-Key header.",
        ),
      );
    }

    const storageKey = this.#buildStorageKey({
      tenantId: input.tenantId,
      ...(input.actorId === undefined ? {} : { actorId: input.actorId }),
      routeKey: input.routeKey,
      ...(input.method === undefined ? {} : { method: input.method }),
      ...(input.path === undefined ? {} : { path: input.path }),
      idempotencyKey: normalizedKey,
    });
    const payloadHash = IdempotencyCoordinator.#hashCanonical(input.validatedInput);
    const ttlMs = input.policy.ttlMs ?? IdempotencyCoordinator.#DEFAULT_COMPLETED_TTL_MS;
    const waitMs = input.policy.waitForInFlightMs ?? 150;

    const existingRes = await this.#readRecord(storageKey, input.signal);
    if (!existingRes.ok) {
      return err(existingRes.error);
    }
    const existing = existingRes.value;
    if (existing !== null) {
      if (existing.payloadHash !== payloadHash) {
        return err(
          domainConflict(
            "IDEMPOTENCY_PAYLOAD_MISMATCH",
            "Idempotency-Key was previously used with a different request payload.",
          ),
        );
      }
      if (existing.status === "completed" && existing.response !== undefined) {
        return ok(
          IdempotencyCoordinator.#buildReplayedResponse(existing.response, input.responseHeaders),
        );
      }
      if (existing.status === "in_flight" && this.#lockPort === undefined) {
        const waited = await this.#waitForCompleted(
          storageKey,
          payloadHash,
          waitMs,
          input.signal,
          input.responseHeaders,
        );
        if (waited !== null) {
          return waited;
        }
        return err(
          transientFault(
            "IDEMPOTENCY_IN_FLIGHT",
            "An identical request with this Idempotency-Key is currently in progress.",
            250,
          ),
        );
      }
    }

    const ownerId = this.#ids.nextId();
    const lockRes =
      this.#lockPort === undefined
        ? ok(null)
        : await this.#lockPort.acquire(`lock:${storageKey}`, {
            ownerId,
            ttlMs: this.#lockTtlMs,
            ...(input.signal === undefined ? {} : { signal: input.signal }),
          });
    if (!lockRes.ok) {
      return err(lockRes.error);
    }
    if (this.#lockPort !== undefined && lockRes.value === null) {
      const waited = await this.#waitForCompleted(
        storageKey,
        payloadHash,
        waitMs,
        input.signal,
        input.responseHeaders,
      );
      if (waited !== null) {
        return waited;
      }
      return err(
        transientFault(
          "IDEMPOTENCY_IN_FLIGHT",
          "An identical request with this Idempotency-Key is currently in progress.",
          250,
        ),
      );
    }

    const lockHandle = lockRes.value;
    let renewTimer: ReturnType<typeof setInterval> | undefined;
    if (lockHandle !== null) {
      const renewIntervalMs = Math.max(100, Math.floor(this.#lockTtlMs / 3));
      const renewOnce = async (): Promise<void> => {
        try {
          await lockHandle.renew(this.#lockTtlMs);
        } catch {
          // Ignore transient renewal errors; next interval retries.
        }
      };
      renewTimer = setInterval(() => {
        void renewOnce();
      }, renewIntervalMs);
      renewTimer.unref();
    }

    try {
      const recheckRes = await this.#readRecord(storageKey, input.signal);
      if (!recheckRes.ok) {
        return err(recheckRes.error);
      }
      const recheck = recheckRes.value;
      if (recheck !== null) {
        if (recheck.payloadHash !== payloadHash) {
          return err(
            domainConflict(
              "IDEMPOTENCY_PAYLOAD_MISMATCH",
              "Idempotency-Key was previously used with a different request payload.",
            ),
          );
        }
        if (recheck.status === "completed" && recheck.response !== undefined) {
          return ok(
            IdempotencyCoordinator.#buildReplayedResponse(recheck.response, input.responseHeaders),
          );
        }
        if (recheck.status === "in_flight" && this.#lockPort === undefined) {
          const waited = await this.#waitForCompleted(
            storageKey,
            payloadHash,
            waitMs,
            input.signal,
            input.responseHeaders,
          );
          if (waited !== null) {
            return waited;
          }
          return err(
            transientFault(
              "IDEMPOTENCY_IN_FLIGHT",
              "An identical request with this Idempotency-Key is currently in progress.",
              250,
            ),
          );
        }
      }

      const markInFlightRes = await this.#writeRecord(
        storageKey,
        { key: normalizedKey, payloadHash, status: "in_flight", createdAtMs: this.#clock.nowMs() },
        this.#inFlightTtlMs,
        input.signal,
      );
      if (!markInFlightRes.ok) {
        return err(markInFlightRes.error);
      }

      let response: TransportResponse;
      try {
        response = await input.runHandler();
      } catch (error) {
        await this.#deleteRecordSafely(storageKey);
        throw error;
      }

      if (!this.#shouldCacheStatus(response.statusCode)) {
        await this.#deleteRecordSafely(storageKey);
        return ok(response);
      }

      const markCompletedRes = await this.#writeRecord(
        storageKey,
        {
          key: normalizedKey,
          payloadHash,
          status: "completed",
          response,
          createdAtMs: this.#clock.nowMs(),
        },
        ttlMs,
        input.signal,
      );
      if (!markCompletedRes.ok) {
        return err(markCompletedRes.error);
      }

      return ok(response);
    } finally {
      if (renewTimer !== undefined) {
        clearInterval(renewTimer);
      }
      if (lockHandle !== null) {
        try {
          await lockHandle.release();
        } catch {
          // Guard lock release failures so they never mask handler responses or faults.
        }
      }
    }
  }

  #buildStorageKey(parts: {
    readonly tenantId: string | null;
    readonly actorId?: string | null;
    readonly routeKey: string;
    readonly method?: string;
    readonly path?: string;
    readonly idempotencyKey: string;
  }): string {
    const tenantSegment = parts.tenantId ?? "global";
    const actorSegment = this.#scopeByActor ? `:${parts.actorId ?? "anon"}` : "";
    const methodSegment = parts.method === undefined ? "" : `:${parts.method.toUpperCase()}`;
    const pathSegment = parts.path === undefined ? "" : `:${parts.path}`;
    return `idem:${tenantSegment}${actorSegment}:${parts.routeKey}${methodSegment}${pathSegment}:${parts.idempotencyKey}`;
  }

  async #waitForCompleted(
    storageKey: string,
    payloadHash: string,
    maxWaitMs: number,
    signal: AbortSignal | undefined,
    currentHeaders: Readonly<Record<string, string>> | undefined,
  ): Promise<Result<TransportResponse, PlatformFault> | null> {
    if (maxWaitMs <= 0) {
      return null;
    }
    const clockDeadline = this.#clock.monotonicMs() + maxWaitMs;
    const wallDeadline = performance.now() + maxWaitMs;
    let sawInFlight = false;

    while (true) {
      if (signal?.aborted === true) {
        return null;
      }
      // oxlint-disable-next-line no-await-in-loop
      const readRes = await this.#readRecord(storageKey, signal);
      if (!readRes.ok) {
        return err(readRes.error);
      }
      const record = readRes.value;
      if (record !== null) {
        if (record.payloadHash !== payloadHash) {
          return err(
            domainConflict(
              "IDEMPOTENCY_PAYLOAD_MISMATCH",
              "Idempotency-Key was previously used with a different request payload.",
            ),
          );
        }
        if (record.status === "completed" && record.response !== undefined) {
          return ok(IdempotencyCoordinator.#buildReplayedResponse(record.response, currentHeaders));
        }
        if (record.status === "in_flight") {
          sawInFlight = true;
        }
      } else if (sawInFlight) {
        return null;
      }

      const remainingClockMs = clockDeadline - this.#clock.monotonicMs();
      const remainingWallMs = wallDeadline - performance.now();
      const remainingMs = Math.min(remainingClockMs, remainingWallMs);
      if (remainingMs <= 0) {
        return null;
      }
      // oxlint-disable-next-line no-await-in-loop
      await IdempotencyCoordinator.#sleepAbortable(Math.min(15, remainingMs), signal);
    }
  }

  async #readRecord(
    key: string,
    signal: AbortSignal | undefined,
  ): Promise<Result<IdempotencyRecord | null, PlatformFault>> {
    if (this.#cache === undefined) {
      return ok(null);
    }
    try {
      const res = await this.#cache.get<IdempotencyRecord>(
        key,
        signal === undefined ? undefined : { signal },
      );
      if (!res.ok) {
        return this.#failClosedOnCacheError ? err(res.error) : ok(null);
      }
      return ok(res.value);
    } catch {
      if (this.#failClosedOnCacheError) {
        return err(
          transientFault(
            "IDEMPOTENCY_STORE_UNAVAILABLE",
            "Idempotency cache store is unavailable.",
            250,
          ),
        );
      }
      return ok(null);
    }
  }

  async #writeRecord(
    key: string,
    record: IdempotencyRecord,
    ttlMs: number,
    signal: AbortSignal | undefined,
  ): Promise<Result<void, PlatformFault>> {
    if (this.#cache === undefined) {
      return ok(undefined);
    }
    try {
      const res = await this.#cache.set(key, record, {
        ttlMs,
        ...(signal === undefined ? {} : { signal }),
      });
      if (!res.ok) {
        return this.#failClosedOnCacheError ? err(res.error) : ok(undefined);
      }
      return ok(undefined);
    } catch {
      if (this.#failClosedOnCacheError) {
        return err(
          transientFault(
            "IDEMPOTENCY_STORE_UNAVAILABLE",
            "Idempotency cache store is unavailable.",
            250,
          ),
        );
      }
      return ok(undefined);
    }
  }

  async #deleteRecordSafely(key: string): Promise<void> {
    if (this.#cache === undefined) {
      return;
    }
    try {
      await this.#cache.delete(key);
    } catch {
      // Best-effort cleanup of in-flight record on failure or non-cacheable status.
    }
  }

  static #buildReplayedResponse(
    cached: TransportResponse,
    currentHeaders: Readonly<Record<string, string>> | undefined,
  ): TransportResponse {
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(cached.headers)) {
      const lower = key.toLowerCase();
      if (lower === "x-correlation-id" || lower.startsWith("x-ratelimit-")) {
        continue;
      }
      headers[key] = value;
    }
    if (currentHeaders !== undefined) {
      for (const [key, value] of Object.entries(currentHeaders)) {
        const lower = key.toLowerCase();
        if (lower === "x-correlation-id" || lower.startsWith("x-ratelimit-")) {
          headers[lower] = value;
        }
      }
    }
    headers["x-idempotency-replayed"] = "true";
    return { ...cached, headers };
  }

  static async #sleepAbortable(ms: number, signal: AbortSignal | undefined): Promise<void> {
    if (ms <= 0 || signal?.aborted === true) {
      return;
    }
    await new Promise<void>((resolve) => {
      const state: { timer: ReturnType<typeof setTimeout> | undefined } = { timer: undefined };
      const onAbort = (): void => {
        if (state.timer !== undefined) {
          clearTimeout(state.timer);
        }
        resolve();
      };
      state.timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }

  static #hasControlChars(value: string): boolean {
    for (let idx = 0; idx < value.length; idx += 1) {
      const code = value.charCodeAt(idx);
      if (code <= 31 || code === 127) {
        return true;
      }
    }
    return false;
  }

  static #compareCodeUnits(left: string, right: string): number {
    if (left < right) {
      return -1;
    }
    if (left > right) {
      return 1;
    }
    return 0;
  }

  static #hashCanonical(value: unknown): string {
    return createHash("sha256")
      .update(IdempotencyCoordinator.#canonicalJson(value, new WeakSet()), "utf8")
      .digest("hex");
  }

  static #canonicalJson(value: unknown, seen: WeakSet<object>): string {
    if (value === undefined || value === null) {
      return "null";
    }
    if (typeof value === "bigint") {
      return `{"$bigint":${JSON.stringify(value.toString())}}`;
    }
    if (typeof value !== "object") {
      return JSON.stringify(value);
    }
    if (seen.has(value)) {
      return '{"$circular":true}';
    }
    if (value instanceof Date) {
      const iso = Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString();
      return `{"$date":${JSON.stringify(iso)}}`;
    }
    if (value instanceof RegExp) {
      return `{"$regexp":${JSON.stringify(value.source)},"flags":${JSON.stringify(value.flags)}}`;
    }
    if (value instanceof Uint8Array) {
      const b64 = Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString("base64");
      return `{"$bytes":${JSON.stringify(b64)}}`;
    }

    seen.add(value);
    try {
      if (value instanceof Set) {
        const items: string[] = [];
        for (const item of value) {
          items.push(IdempotencyCoordinator.#canonicalJson(item, seen));
        }
        items.sort(IdempotencyCoordinator.#compareCodeUnits);
        return `{"$set":[${items.join(",")}]}`;
      }
      if (value instanceof Map) {
        const pairs: Array<readonly [string, string]> = [];
        for (const [k, v] of value.entries()) {
          pairs.push([
            IdempotencyCoordinator.#canonicalJson(k, seen),
            IdempotencyCoordinator.#canonicalJson(v, seen),
          ]);
        }
        pairs.sort(([leftKey, leftVal], [rightKey, rightVal]) => {
          const keyOrder = IdempotencyCoordinator.#compareCodeUnits(leftKey, rightKey);
          return keyOrder !== 0
            ? keyOrder
            : IdempotencyCoordinator.#compareCodeUnits(leftVal, rightVal);
        });
        return `{"$map":[${pairs.map(([k, v]) => `[${k},${v}]`).join(",")}]}`;
      }
      if (Array.isArray(value)) {
        return `[${value.map((item) => IdempotencyCoordinator.#canonicalJson(item, seen)).join(",")}]`;
      }
      const sortedEntries = Object.entries(value).toSorted(([left], [right]) =>
        IdempotencyCoordinator.#compareCodeUnits(left, right),
      );
      const entries: string[] = [];
      for (const [key, val] of sortedEntries) {
        if (val !== undefined) {
          entries.push(
            `${JSON.stringify(key)}:${IdempotencyCoordinator.#canonicalJson(val, seen)}`,
          );
        }
      }
      return `{${entries.join(",")}}`;
    } finally {
      seen.delete(value);
    }
  }
}
