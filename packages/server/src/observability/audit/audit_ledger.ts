import { createHash } from "node:crypto";

import { err, ok } from "../../result-pipeline/index.js";

import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { AuditEntryRecord, CryptoProviderPort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class AuditLedger {
  readonly #records: AuditEntryRecord[] = [];
  readonly #clock: ClockPort;
  readonly #ids: IdGeneratorPort;
  readonly #ambientContext: AmbientContextStore;
  readonly #crypto?: CryptoProviderPort;
  readonly #signProfile?: string;
  #lastRecordHash = "GENESIS";

  constructor(options: {
    readonly clock: ClockPort;
    readonly ids: IdGeneratorPort;
    readonly ambientContext: AmbientContextStore;
    readonly crypto?: CryptoProviderPort;
    readonly signProfile?: string;
  }) {
    this.#clock = options.clock;
    this.#ids = options.ids;
    this.#ambientContext = options.ambientContext;
    if (options.crypto !== undefined) {
      this.#crypto = options.crypto;
    }
    if (options.signProfile !== undefined) {
      this.#signProfile = options.signProfile;
    }
  }

  async record(input: {
    readonly action: string;
    readonly entityType: string;
    readonly entityId: string;
    readonly before?: unknown;
    readonly after?: unknown;
  }): Promise<Result<AuditEntryRecord, PlatformFault>> {
    const frame = this.#ambientContext.getCurrent();
    const baseRecord: AuditEntryRecord = {
      id: this.#ids.nextId(),
      timestamp: this.#clock.nowIso(),
      tenantId: frame?.tenantId ?? null,
      actorId: frame?.actor?.subjectId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      beforeHash: input.before === undefined ? null : AuditLedger.#hashPayload(input.before),
      afterHash: input.after === undefined ? null : AuditLedger.#hashPayload(input.after),
      traceId: frame?.traceId ?? "00000000000000000000000000000000",
      previousRecordHash: this.#lastRecordHash,
    };

    let finalized: AuditEntryRecord = baseRecord;
    if (this.#crypto !== undefined && this.#signProfile !== undefined) {
      const canonical = Buffer.from(AuditLedger.#canonicalString(baseRecord), "utf8");
      const signed = await this.#crypto.sign(this.#signProfile, canonical);
      if (!signed.ok) {
        return err(signed.error);
      }
      finalized = {
        ...baseRecord,
        signature: Buffer.from(signed.value.signature).toString("base64url"),
        keyId: signed.value.keyId,
      };
    }

    this.#lastRecordHash = AuditLedger.#hashPayload(finalized);

    const activeTx = frame?.activeTransaction ?? null;
    if (activeTx !== null) {
      activeTx.stageAuditRecord(finalized);
      activeTx.onCommit(() => {
        this.#records.push(finalized);
      });
    } else {
      this.#records.push(finalized);
    }

    return ok(finalized);
  }

  getRecords(): readonly AuditEntryRecord[] {
    return [...this.#records];
  }

  async verifyChain(
    records: readonly AuditEntryRecord[] = this.#records,
  ): Promise<Result<boolean, PlatformFault>> {
    let expectedPreviousHash = "GENESIS";
    const signatureChecks: Array<Promise<Result<boolean, PlatformFault>>> = [];
    for (const entry of records) {
      if (entry.previousRecordHash !== expectedPreviousHash) {
        return ok(false);
      }
      if (
        entry.signature !== undefined &&
        this.#crypto !== undefined &&
        this.#signProfile !== undefined
      ) {
        const unsigned: AuditEntryRecord = {
          id: entry.id,
          timestamp: entry.timestamp,
          tenantId: entry.tenantId,
          actorId: entry.actorId,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId,
          beforeHash: entry.beforeHash,
          afterHash: entry.afterHash,
          traceId: entry.traceId,
          previousRecordHash: entry.previousRecordHash,
        };
        const payload = Buffer.from(AuditLedger.#canonicalString(unsigned), "utf8");
        const sigBytes = Buffer.from(entry.signature, "base64url");
        signatureChecks.push(
          this.#crypto.verify(this.#signProfile, payload, sigBytes, entry.keyId),
        );
      }
      expectedPreviousHash = AuditLedger.#hashPayload(entry);
    }
    const results = await Promise.all(signatureChecks);
    for (const verified of results) {
      if (!verified.ok) {
        return err(verified.error);
      }
      if (!verified.value) {
        return ok(false);
      }
    }
    return ok(true);
  }

  static #hashPayload(value: unknown): string {
    return createHash("sha256").update(JSON.stringify(value)).digest("hex");
  }

  static #canonicalString(record: AuditEntryRecord): string {
    return JSON.stringify({
      id: record.id,
      timestamp: record.timestamp,
      tenantId: record.tenantId,
      actorId: record.actorId,
      action: record.action,
      entityType: record.entityType,
      entityId: record.entityId,
      beforeHash: record.beforeHash,
      afterHash: record.afterHash,
      traceId: record.traceId,
      previousRecordHash: record.previousRecordHash ?? "",
    });
  }
}
