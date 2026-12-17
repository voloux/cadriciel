import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { SystemClock } from "../../contracts/index.js";

import type { ClockPort } from "../../contracts/index.js";
import type { WormAuditEntry } from "../types/worm_audit_entry.js";

export class WormAuditLedger {
  static readonly GENESIS_HASH = "0".repeat(64);
  static readonly MIN_HIGH_RISK_RETENTION_DAYS = 180;
  static readonly HIGH_ASSURANCE_RETENTION_DAYS = 730;

  readonly #entries: WormAuditEntry[] = [];
  readonly #clock: ClockPort;
  readonly #signingKey?: Buffer;
  #lastHash = WormAuditLedger.GENESIS_HASH;

  constructor(options?: { readonly clock?: ClockPort; readonly signingKey?: string | Buffer }) {
    this.#clock = options?.clock ?? new SystemClock();
    if (options?.signingKey !== undefined) {
      this.#signingKey = Buffer.isBuffer(options.signingKey)
        ? options.signingKey
        : Buffer.from(options.signingKey, "utf8");
    }
  }

  record(input: {
    readonly tenantId: string;
    readonly runId?: string;
    readonly actorNhi: string;
    readonly subjectUserId?: string;
    readonly eventType: WormAuditEntry["eventType"];
    readonly payload: unknown;
    readonly summary: string;
    readonly retentionDays?: number;
  }): WormAuditEntry {
    const seq = this.#entries.length + 1;
    const nowMs = this.#clock.nowMs();
    const retentionDays = Math.max(
      input.retentionDays ?? WormAuditLedger.MIN_HIGH_RISK_RETENTION_DAYS,
      WormAuditLedger.MIN_HIGH_RISK_RETENTION_DAYS,
    );
    const retentionUntilIso = new Date(nowMs + retentionDays * 86_400_000).toISOString();
    const payloadSha256 = createHash("sha256")
      .update(JSON.stringify(input.payload ?? null))
      .digest("hex");

    const base = {
      seq,
      id: `audit_${String(seq).padStart(7, "0")}`,
      timestampIso: new Date(nowMs).toISOString(),
      tenantId: input.tenantId,
      ...(input.runId !== undefined ? { runId: input.runId } : {}),
      actorNhi: input.actorNhi,
      ...(input.subjectUserId !== undefined ? { subjectUserId: input.subjectUserId } : {}),
      eventType: input.eventType,
      payloadSha256,
      summary: input.summary,
      retentionUntilIso,
      previousHash: this.#lastHash,
    };

    const entryHash = WormAuditLedger.#computeEntryHash(base);
    const signature =
      this.#signingKey === undefined
        ? undefined
        : createHmac("sha256", this.#signingKey).update(entryHash).digest("hex");

    const finalized: WormAuditEntry = Object.freeze({
      ...base,
      entryHash,
      ...(signature !== undefined ? { signature } : {}),
    });

    this.#entries.push(finalized);
    this.#lastHash = entryHash;
    return finalized;
  }

  getEntries(filter?: {
    readonly tenantId?: string;
    readonly runId?: string;
    readonly eventType?: WormAuditEntry["eventType"];
  }): readonly WormAuditEntry[] {
    return this.#entries.filter((entry) => {
      if (filter?.tenantId !== undefined && entry.tenantId !== filter.tenantId) {
        return false;
      }
      if (filter?.runId !== undefined && entry.runId !== filter.runId) {
        return false;
      }
      if (filter?.eventType !== undefined && entry.eventType !== filter.eventType) {
        return false;
      }
      return true;
    });
  }

  verifyIntegrity(entries: readonly WormAuditEntry[] = this.#entries): boolean {
    let expectedPrevious = WormAuditLedger.GENESIS_HASH;
    for (let idx = 0; idx < entries.length; idx += 1) {
      const entry = entries[idx];
      if (entry === undefined) {
        return false;
      }
      if (entry.seq !== idx + 1 || entry.previousHash !== expectedPrevious) {
        return false;
      }
      const recomputed = WormAuditLedger.#computeEntryHash({
        seq: entry.seq,
        id: entry.id,
        timestampIso: entry.timestampIso,
        tenantId: entry.tenantId,
        ...(entry.runId !== undefined ? { runId: entry.runId } : {}),
        actorNhi: entry.actorNhi,
        ...(entry.subjectUserId !== undefined ? { subjectUserId: entry.subjectUserId } : {}),
        eventType: entry.eventType,
        payloadSha256: entry.payloadSha256,
        summary: entry.summary,
        retentionUntilIso: entry.retentionUntilIso,
        previousHash: entry.previousHash,
      });
      if (recomputed !== entry.entryHash) {
        return false;
      }
      if (this.#signingKey !== undefined) {
        if (entry.signature === undefined) {
          return false;
        }
        const expectedSig = createHmac("sha256", this.#signingKey)
          .update(entry.entryHash)
          .digest("hex");
        const sigBuf = Buffer.from(entry.signature, "hex");
        const expBuf = Buffer.from(expectedSig, "hex");
        if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
          return false;
        }
      }
      expectedPrevious = entry.entryHash;
    }
    return true;
  }

  static #computeEntryHash(payload: Readonly<Record<string, unknown>>): string {
    return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  }
}
