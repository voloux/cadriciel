import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import type {
  BucketPort,
  DocumentStorePort,
  KeyValueCachePort,
  LockPort,
  NativeEscapeHatchOptions,
  QueryFilter,
  QueryOptions,
  RelationalStorePort,
  SearchPort,
  TransactionHandle,
  TransactionPort,
} from "../../../dist/ports/index.js";

interface SampleOrderRecord {
  readonly id: string;
  readonly amountCents: number;
  readonly status: "pending" | "paid";
}

function collectPortSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (entry.name === "tests") {
        continue;
      }
      results.push(...collectPortSourceFiles(path.join(dir, entry.name)));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      results.push(path.join(dir, entry.name));
    }
  }
  return results;
}

void describe("ports contracts", () => {
  void it("enforces compile-time tenantScopeAttested, QueryOptions typing, and exactOptionalPropertyTypes forwarding", () => {
    const validEscapeHatch: NativeEscapeHatchOptions = {
      vendor: "postgres",
      operation: "advisory_lock",
      tenantScopeAttested: true,
      tenantId: undefined,
      auditReason: undefined,
      signal: undefined,
    };
    assert.equal(validEscapeHatch.tenantScopeAttested, true);

    const invalidEscapeHatch: NativeEscapeHatchOptions = {
      vendor: "postgres",
      operation: "raw_query",
      // @ts-expect-error -- NativeEscapeHatchOptions requires tenantScopeAttested to be literal true
      tenantScopeAttested: false,
    };
    assert.equal(invalidEscapeHatch.vendor, "postgres");

    const validFilter: QueryFilter<SampleOrderRecord> = {
      status: "paid",
      amountCents: { gte: 100, lte: 5000 },
    };
    const validQuery: QueryOptions<SampleOrderRecord> = {
      where: validFilter,
      orderBy: { field: "amountCents", direction: "desc" },
      tx: undefined,
      signal: undefined,
    };
    assert.equal(validQuery.orderBy?.field, "amountCents");

    const invalidFilterType: QueryOptions<SampleOrderRecord> = {
      where: {
        // @ts-expect-error -- amountCents must be number or QueryRangeOperator<number>
        amountCents: "not-a-number",
      },
    };
    assert.ok(invalidFilterType.where !== undefined);

    const invalidOrderByField: QueryOptions<SampleOrderRecord> = {
      // @ts-expect-error -- orderBy.field must be keyof SampleOrderRecord
      orderBy: { field: "nonExistentColumn", direction: "asc" },
    };
    assert.ok(invalidOrderByField.orderBy !== undefined);

    // Verify exactOptionalPropertyTypes explicit undefined forwarding across port method signatures
    type RelationalUpdateOpts = NonNullable<Parameters<RelationalStorePort["update"]>[3]>;
    type RelationalSoftDeleteOpts = NonNullable<Parameters<RelationalStorePort["softDelete"]>[3]>;
    type RelationalIncrementOpts = NonNullable<
      Parameters<NonNullable<RelationalStorePort["increment"]>>[4]
    >;
    type DocumentPutOpts = NonNullable<Parameters<DocumentStorePort["putDocument"]>[3]>;
    type BucketDeleteOpts = NonNullable<Parameters<BucketPort["deleteObject"]>[2]>;
    type BucketGetOpts = NonNullable<Parameters<BucketPort["getObject"]>[3]>;
    type CacheGetOpts = NonNullable<Parameters<KeyValueCachePort["get"]>[1]>;
    type LockAcquireOpts = Parameters<LockPort["acquire"]>[1];
    type SearchRemoveOpts = NonNullable<Parameters<SearchPort["removeDocument"]>[2]>;
    type TxBeginOpts = NonNullable<Parameters<TransactionPort["begin"]>[1]>;

    const maybeTx: TransactionHandle | undefined = undefined;
    const maybeSignal: AbortSignal | undefined = undefined;
    const maybeVersion: number | undefined = undefined;
    const maybeVersionId: string | undefined = undefined;

    const relUpdateOpts: RelationalUpdateOpts = { tx: maybeTx };
    const relSoftDeleteOpts: RelationalSoftDeleteOpts = {
      expectedVersion: maybeVersion,
      tx: maybeTx,
    };
    const relIncrementOpts: RelationalIncrementOpts = {
      expectedVersion: maybeVersion,
      tx: maybeTx,
      signal: maybeSignal,
    };
    const docPutOpts: DocumentPutOpts = { tx: maybeTx, signal: maybeSignal };
    const bucketDeleteOpts: BucketDeleteOpts = { versionId: maybeVersionId, signal: maybeSignal };
    const bucketGetOpts: BucketGetOpts = { signal: maybeSignal };
    const cacheGetOpts: CacheGetOpts = { signal: maybeSignal };
    const lockAcquireOpts: LockAcquireOpts = {
      ownerId: "worker-1",
      ttlMs: 5000,
      signal: maybeSignal,
    };
    const searchRemoveOpts: SearchRemoveOpts = { signal: maybeSignal };
    const txBeginOpts: TxBeginOpts = { signal: maybeSignal };

    assert.equal(relUpdateOpts.tx, undefined);
    assert.equal(relSoftDeleteOpts.expectedVersion, undefined);
    assert.equal(relIncrementOpts.signal, undefined);
    assert.equal(docPutOpts.tx, undefined);
    assert.equal(bucketDeleteOpts.versionId, undefined);
    assert.equal(bucketGetOpts.signal, undefined);
    assert.equal(cacheGetOpts.signal, undefined);
    assert.equal(lockAcquireOpts.signal, undefined);
    assert.equal(searchRemoveOpts.signal, undefined);
    assert.equal(txBeginOpts.signal, undefined);
  });

  void it("contains zero node:* imports anywhere under packages/server/src/ports/", () => {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const portsDir = path.resolve(currentDir, "..");
    const sourceFiles = collectPortSourceFiles(portsDir);

    assert.ok(sourceFiles.length > 0, "Expected at least one source file under src/ports/");

    const nodeImportRegex = /(?:from|import)\s+["']node:/;
    const violations: string[] = [];
    for (const filePath of sourceFiles) {
      const content = readFileSync(filePath, "utf8");
      if (nodeImportRegex.test(content)) {
        violations.push(path.relative(portsDir, filePath));
      }
    }
    assert.deepEqual(
      violations,
      [],
      `Found forbidden node:* imports in ports: ${violations.join(", ")}`,
    );
  });
});
