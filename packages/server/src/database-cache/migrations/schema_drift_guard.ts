import { createHash } from "node:crypto";

import { createPlatformFault, err, ok } from "../../result-pipeline/index.js";

import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { MigrationManifestEntry } from "../types/migration_manifest_entry.js";

export class SchemaDriftGuard {
  static computeChecksum(ddl: string): string {
    const normalized = ddl.replaceAll("\r\n", "\n").replaceAll("\r", "\n").trim();
    return createHash("sha256").update(normalized, "utf8").digest("hex");
  }

  static verify(
    expected: Readonly<Record<string, string>>,
    actual: Readonly<Record<string, string>>,
    options?: { readonly allowExtraMigrations?: boolean },
  ): Result<void, PlatformFault> {
    const missing: string[] = [];
    const modified: Array<{
      readonly version: string;
      readonly expected: string;
      readonly actual: string;
    }> = [];
    const unexpected: string[] = [];
    const mismatches: string[] = [];

    for (const [version, expectedHash] of Object.entries(expected)) {
      if (!Object.hasOwn(actual, version)) {
        missing.push(version);
        mismatches.push(`Missing migration "${version}" on live database.`);
      } else {
        const liveHash = actual[version];
        if (liveHash !== expectedHash) {
          modified.push({ version, expected: expectedHash, actual: liveHash ?? "" });
          mismatches.push(
            `Schema drift on "${version}": expected checksum ${expectedHash}, found ${liveHash ?? "undefined"}.`,
          );
        }
      }
    }

    if (options?.allowExtraMigrations !== true) {
      for (const version of Object.keys(actual)) {
        if (!Object.hasOwn(expected, version)) {
          unexpected.push(version);
          mismatches.push(`Unexpected migration "${version}" found on live database.`);
        }
      }
    }

    if (mismatches.length > 0) {
      return err(
        createPlatformFault({
          code: "SCHEMA_DRIFT_DETECTED",
          faultClass: "InternalFault",
          message: `Database schema drift verification failed: ${mismatches.join(" ")}`,
          retryable: false,
          details: { missing, modified, unexpected },
        }),
      );
    }
    return ok(undefined);
  }

  static toChecksumMap(
    entries: readonly MigrationManifestEntry[],
  ): Readonly<Record<string, string>> {
    const map: Record<string, string> = {};
    for (const entry of entries) {
      if (Object.hasOwn(map, entry.version)) {
        throw new Error(`Duplicate migration version "${entry.version}" in manifest.`);
      }
      map[entry.version] = entry.checksum;
    }
    return map;
  }
}
