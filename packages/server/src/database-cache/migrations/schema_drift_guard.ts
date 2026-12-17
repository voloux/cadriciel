import { createHash } from "node:crypto";

import { err, internalFault, ok } from "../../result-pipeline/index.js";

import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { MigrationManifestEntry } from "../types/migration_manifest_entry.js";

export class SchemaDriftGuard {
  static computeChecksum(ddl: string): string {
    return createHash("sha256").update(ddl.trim(), "utf8").digest("hex");
  }

  static verify(
    expected: Readonly<Record<string, string>>,
    actual: Readonly<Record<string, string>>,
  ): Result<void, PlatformFault> {
    const mismatches: string[] = [];
    for (const [version, expectedHash] of Object.entries(expected)) {
      const liveHash = actual[version];
      if (liveHash === undefined) {
        mismatches.push(`Missing migration "${version}" on live database.`);
      } else if (liveHash !== expectedHash) {
        mismatches.push(
          `Schema drift on "${version}": expected checksum ${expectedHash}, found ${liveHash}.`,
        );
      }
    }
    if (mismatches.length > 0) {
      return err(
        internalFault(
          undefined,
          `Database schema drift verification failed: ${mismatches.join(" ")}`,
        ),
      );
    }
    return ok(undefined);
  }

  static toChecksumMap(
    entries: readonly MigrationManifestEntry[],
  ): Readonly<Record<string, string>> {
    const map: Record<string, string> = {};
    for (const entry of entries) {
      map[entry.version] = entry.checksum;
    }
    return map;
  }
}
