import { createHash } from "node:crypto";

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
  readonly #cache?: KeyValueCachePort;
  readonly #lockPort?: LockPort;
  readonly #clock: ClockPort;
  readonly #ids: IdGeneratorPort;

  constructor(options: {
    readonly cache?: KeyValueCachePort;
    readonly lockPort?: LockPort;
    readonly clock: ClockPort;
    readonly ids: IdGeneratorPort;
  }) {
    if (options.cache !== undefined) {
      this.#cache = options.cache;
    }
    if (options.lockPort !== undefined) {
      this.#lockPort = options.lockPort;
    }
    this.#clock = options.clock;
    this.#ids = options.ids;
  }

  async execute(input: {
    readonly routeKey: string;
    readonly policy: ContractIdempotencyPolicy | undefined;
    readonly idempotencyKey: string | undefined;
    readonly tenantId: string | null;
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

    const storageKey = `idem:${input.tenantId ?? "global"}:${input.routeKey}:${input.idempotencyKey}`;
    const payloadHash = IdempotencyCoordinator.#hashCanonical(input.validatedInput);
    const ttlMs = input.policy.ttlMs ?? 86_400_000;

    const existing = await this.#readRecord(storageKey);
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
        return ok({
          ...existing.response,
          headers: { ...existing.response.headers, "x-idempotency-replayed": "true" },
        });
      }
    }

    const ownerId = this.#ids.nextId();
    const lockRes =
      this.#lockPort === undefined
        ? ok(null)
        : await this.#lockPort.acquire(`lock:${storageKey}`, { ownerId, ttlMs: 30_000 });
    if (!lockRes.ok) {
      return err(lockRes.error);
    }
    if (this.#lockPort !== undefined && lockRes.value === null) {
      const waited = await this.#waitForCompleted(
        storageKey,
        payloadHash,
        input.policy.waitForInFlightMs ?? 150,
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

    try {
      const recheck = await this.#readRecord(storageKey);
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
          return ok({
            ...recheck.response,
            headers: { ...recheck.response.headers, "x-idempotency-replayed": "true" },
          });
        }
      }

      await this.#writeRecord(
        storageKey,
        {
          key: input.idempotencyKey,
          payloadHash,
          status: "in_flight",
          createdAtMs: this.#clock.nowMs(),
        },
        ttlMs,
      );

      const response = await input.runHandler();
      await this.#writeRecord(
        storageKey,
        {
          key: input.idempotencyKey,
          payloadHash,
          status: "completed",
          response,
          createdAtMs: this.#clock.nowMs(),
        },
        ttlMs,
      );
      return ok(response);
    } finally {
      if (lockRes.value !== null) {
        await lockRes.value.release();
      }
    }
  }

  async #waitForCompleted(
    storageKey: string,
    payloadHash: string,
    maxWaitMs: number,
  ): Promise<Result<TransportResponse, PlatformFault> | null> {
    if (maxWaitMs <= 0) {
      return null;
    }
    const deadline = this.#clock.monotonicMs() + maxWaitMs;
    const poll = async (): Promise<Result<TransportResponse, PlatformFault> | null> => {
      const record = await this.#readRecord(storageKey);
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
          return ok({
            ...record.response,
            headers: { ...record.response.headers, "x-idempotency-replayed": "true" },
          });
        }
      }
      if (this.#clock.monotonicMs() >= deadline) {
        return null;
      }
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 15);
        timer.unref();
      });
      return poll();
    };
    return poll();
  }

  async #readRecord(key: string): Promise<IdempotencyRecord | null> {
    if (this.#cache === undefined) {
      return null;
    }
    const res = await this.#cache.get<IdempotencyRecord>(key);
    return res.ok ? res.value : null;
  }

  async #writeRecord(key: string, record: IdempotencyRecord, ttlMs: number): Promise<void> {
    if (this.#cache === undefined) {
      return;
    }
    await this.#cache.set(key, record, { ttlMs });
  }

  static #hashCanonical(value: unknown): string {
    return createHash("sha256").update(IdempotencyCoordinator.#canonicalJson(value)).digest("hex");
  }

  static #canonicalJson(value: unknown): string {
    if (value === undefined) {
      return "null";
    }
    if (value === null || typeof value !== "object") {
      return JSON.stringify(value);
    }
    if (Array.isArray(value)) {
      return `[${value.map((item) => IdempotencyCoordinator.#canonicalJson(item)).join(",")}]`;
    }
    const sortedEntries = Object.entries(value).toSorted(([left], [right]) =>
      left.localeCompare(right),
    );
    const entries: string[] = [];
    for (const [key, val] of sortedEntries) {
      if (val !== undefined) {
        entries.push(`${JSON.stringify(key)}:${IdempotencyCoordinator.#canonicalJson(val)}`);
      }
    }
    return `{${entries.join(",")}}`;
  }
}
