import { domainConflict, internalFault, transientFault } from "../../result-pipeline/index.js";

import type { PlatformFault } from "../../result-pipeline/index.js";

export class DriverTelemetryScrubber {
  static scrubSql(sql: string): string {
    return sql
      .replaceAll(/'[^']*'/g, "'[REDACTED_PARAM]'")
      .replaceAll(/\b\d{5,}\b/g, "[REDACTED_NUM]");
  }

  static classifyVendorError(error: unknown): PlatformFault {
    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof error.code === "string"
        ? error.code
        : "";
    if (code === "23505" || code === "ER_DUP_ENTRY") {
      return domainConflict("UNIQUE_CONSTRAINT_VIOLATION", "Resource already exists.");
    }
    if (code === "40001" || code === "40P01" || code === "ECONNRESET" || code === "ETIMEDOUT") {
      return transientFault("TRANSIENT_STORAGE_ERROR", "Transient database fault.", 100);
    }
    return internalFault(undefined, "Storage driver operation failed.");
  }
}
