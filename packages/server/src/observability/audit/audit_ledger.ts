import { createHash } from "node:crypto";

import { TraceContextPropagator } from "../../execution-context/index.js";
import { err, internalFault, ok } from "../../result-pipeline/index.js";

import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { AuditEntryRecord, CryptoProviderPort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AuditLedgerOptions } from "../types/audit_ledger_options.js";

export class AuditLedger {
  static readonly #ALL_ZERO_TRACE_ID = "00000000000000000000000000000000";
  static readonly #FALLBACK_NON_ZERO_TRACE_ID = "00000000000000000000000000000001";

  readonly #records: AuditEntryRecord[] = [];
  readonly #clock: ClockPort;
  readonly #ids: IdGeneratorPort;
  readonly #ambientContext: AmbientContextStore;
  readonly #crypto?: CryptoProviderPort;
  readonly #signProfile?: string;
  readonly #initialLastRecordHash: string;
  readonly #maxInMemoryRecords?: number;
  readonly #persistRecord?: (record: AuditEntryRecord) => Promise<void> | void;
  readonly #requireSignaturesOnVerify: boolean;
  #lastRecordHash: string;
  #headExpectedPreviousHash: string;
  #writeChain: Promise<void> = Promise.resolve();

  constructor(options: AuditLedgerOptions) {
    this.#clock = options.clock;
    this.#ids = options.ids;
    this.#ambientContext = options.ambientContext;
    if (options.crypto !== undefined) {
      this.#crypto = options.crypto;
    }
    if (options.signProfile !== undefined) {
      this.#signProfile = options.signProfile;
    }
    this.#initialLastRecordHash =
      options.initialLastRecordHash !== undefined && options.initialLastRecordHash.length > 0
        ? options.initialLastRecordHash
        : "GENESIS";
    this.#lastRecordHash = this.#initialLastRecordHash;
    this.#headExpectedPreviousHash = this.#initialLastRecordHash;
    if (
      options.maxInMemoryRecords !== undefined &&
      Number.isFinite(options.maxInMemoryRecords) &&
      options.maxInMemoryRecords >= 0
    ) {
      this.#maxInMemoryRecords = Math.floor(options.maxInMemoryRecords);
    }
    if (options.persistRecord !== undefined) {
      this.#persistRecord = options.persistRecord;
    }
    this.#requireSignaturesOnVerify = options.requireSignaturesOnVerify ?? true;
  }

  async record(input: {
    readonly action: string;
    readonly entityType: string;
    readonly entityId: string;
    readonly before?: unknown;
    readonly after?: unknown;
  }): Promise<Result<AuditEntryRecord, PlatformFault>> {
    const frame = this.#ambientContext.getCurrent();
    const stagedRecord: AuditEntryRecord = {
      id: this.#ids.nextId(),
      timestamp: this.#clock.nowIso(),
      tenantId: frame?.tenantId ?? null,
      actorId: frame?.actor?.subjectId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      beforeHash: input.before === undefined ? null : AuditLedger.#hashPayload(input.before),
      afterHash: input.after === undefined ? null : AuditLedger.#hashPayload(input.after),
      traceId: AuditLedger.#resolveTraceId(frame?.traceId),
    };

    const activeTx = frame?.activeTransaction ?? null;
    if (activeTx !== null) {
      activeTx.stageAuditRecord(stagedRecord);
      activeTx.onCommit(async () => {
        const committed = await this.#enqueueWrite(async () =>
          this.#finalizeAndAppend(stagedRecord, frame?.correlationId),
        );
        if (!committed.ok) {
          throw new Error(committed.error.message);
        }
      });
      return ok(stagedRecord);
    }

    return this.#enqueueWrite(async () =>
      this.#finalizeAndAppend(stagedRecord, frame?.correlationId),
    );
  }

  getRecords(): readonly AuditEntryRecord[] {
    return [...this.#records];
  }

  async verifyChain(
    records?: readonly AuditEntryRecord[],
  ): Promise<Result<boolean, PlatformFault>> {
    const entries = records ?? [...this.#records];
    let expectedPreviousHash =
      records === undefined ? this.#headExpectedPreviousHash : this.#initialLastRecordHash;
    const requiresSignature =
      this.#crypto !== undefined &&
      this.#signProfile !== undefined &&
      this.#requireSignaturesOnVerify;
    const signatureChecks: Array<Promise<Result<boolean, PlatformFault>>> = [];

    for (const entry of entries) {
      if (entry.previousRecordHash !== expectedPreviousHash) {
        return ok(false);
      }
      if (this.#crypto !== undefined && this.#signProfile !== undefined) {
        if (entry.signature === undefined || entry.signature.length === 0) {
          if (requiresSignature) {
            return ok(false);
          }
        } else {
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

  async #finalizeAndAppend(
    stagedRecord: AuditEntryRecord,
    correlationId: string | undefined,
  ): Promise<Result<AuditEntryRecord, PlatformFault>> {
    const baseRecord: AuditEntryRecord = {
      ...stagedRecord,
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

    if (this.#persistRecord !== undefined) {
      try {
        await this.#persistRecord(finalized);
      } catch (error) {
        return err(
          internalFault(correlationId, error instanceof Error ? error.message : String(error)),
        );
      }
    }

    const nextHash = AuditLedger.#hashPayload(finalized);
    this.#lastRecordHash = nextHash;

    if (this.#maxInMemoryRecords === 0) {
      this.#headExpectedPreviousHash = nextHash;
    } else {
      this.#records.push(finalized);
      if (this.#maxInMemoryRecords !== undefined) {
        while (this.#records.length > this.#maxInMemoryRecords) {
          const evicted = this.#records.shift();
          if (evicted !== undefined) {
            this.#headExpectedPreviousHash = AuditLedger.#hashPayload(evicted);
          }
        }
      }
    }

    return ok(finalized);
  }

  async #enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
    const previous = this.#writeChain;
    let release: (() => void) | undefined;
    this.#writeChain = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await task();
    } finally {
      release?.();
    }
  }

  static #resolveTraceId(traceId: string | undefined): string {
    if (traceId !== undefined && traceId.length > 0 && traceId !== AuditLedger.#ALL_ZERO_TRACE_ID) {
      return traceId;
    }
    const generated = TraceContextPropagator.generateTraceId();
    return generated === AuditLedger.#ALL_ZERO_TRACE_ID
      ? AuditLedger.#FALLBACK_NON_ZERO_TRACE_ID
      : generated;
  }

  static #hashPayload(value: unknown): string {
    const serialized = AuditLedger.#canonicalizeValue(value, new WeakSet<object>());
    return createHash("sha256").update(serialized).digest("hex");
  }

  static #canonicalizeValue(value: unknown, ancestors: WeakSet<object>): string {
    if (value === null) {
      return "null";
    }
    switch (typeof value) {
      case "undefined": {
        return '"[undefined]"';
      }
      case "boolean": {
        return value ? "true" : "false";
      }
      case "number": {
        return Number.isFinite(value) ? JSON.stringify(value) : "null";
      }
      case "bigint": {
        return JSON.stringify(`${value.toString()}n`);
      }
      case "string": {
        return JSON.stringify(value);
      }
      case "symbol": {
        return JSON.stringify(value.toString());
      }
      case "function": {
        return '"[Function]"';
      }
      case "object": {
        if (ancestors.has(value)) {
          return '"[Circular]"';
        }
        if (value instanceof Date) {
          return JSON.stringify(
            Number.isFinite(value.getTime()) ? value.toISOString() : "Invalid Date",
          );
        }
        if (value instanceof RegExp) {
          return JSON.stringify(String(value));
        }
        if (Buffer.isBuffer(value) || ArrayBuffer.isView(value)) {
          const bytes = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
          return JSON.stringify(`base64:${bytes.toString("base64")}`);
        }
        if (value instanceof ArrayBuffer) {
          return JSON.stringify(`base64:${Buffer.from(value).toString("base64")}`);
        }
        if (value instanceof Error) {
          return JSON.stringify({ message: value.message, name: value.name });
        }
        ancestors.add(value);
        try {
          if (Array.isArray(value)) {
            const parts = value.map((item) =>
              item === undefined ? "null" : AuditLedger.#canonicalizeValue(item, ancestors),
            );
            return `[${parts.join(",")}]`;
          }
          if (value instanceof Map) {
            const entries = Array.from(
              value.entries(),
              ([entryKey, entryVal]) =>
                `[${AuditLedger.#canonicalizeValue(entryKey, ancestors)},${AuditLedger.#canonicalizeValue(entryVal, ancestors)}]`,
            ).toSorted();
            return `{"__type":"Map","entries":[${entries.join(",")}]}`;
          }
          if (value instanceof Set) {
            const items = Array.from(value.values(), (item) =>
              AuditLedger.#canonicalizeValue(item, ancestors),
            ).toSorted();
            return `{"__type":"Set","values":[${items.join(",")}]}`;
          }
          const sortedEntries = Object.entries(value).toSorted(([left], [right]) => {
            if (left < right) {
              return -1;
            }
            if (left > right) {
              return 1;
            }
            return 0;
          });
          const fields: string[] = [];
          for (const [key, fieldValue] of sortedEntries) {
            if (fieldValue === undefined) {
              continue;
            }
            fields.push(
              `${JSON.stringify(key)}:${AuditLedger.#canonicalizeValue(fieldValue, ancestors)}`,
            );
          }
          return `{${fields.join(",")}}`;
        } finally {
          ancestors.delete(value);
        }
      }
      default: {
        return '"[Unknown]"';
      }
    }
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
