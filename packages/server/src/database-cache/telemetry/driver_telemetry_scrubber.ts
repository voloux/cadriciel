import {
  authorizationFault,
  domainConflict,
  internalFault,
  transientFault,
  validationFault,
} from "../../result-pipeline/index.js";

import type { PlatformFault } from "../../result-pipeline/index.js";

export class DriverTelemetryScrubber {
  static readonly #SENSITIVE_DSN_PARAMS = new Set([
    "password",
    "pass",
    "pwd",
    "secret",
    "token",
    "apikey",
    "api_key",
    "access_token",
    "auth",
    "sslkey",
    "sslpassword",
    "credential",
  ]);

  static readonly #NETWORK_TRANSIENT_CODES = new Set([
    "ECONNRESET",
    "ECONNREFUSED",
    "ETIMEDOUT",
    "EPIPE",
    "ENOTFOUND",
    "EAI_AGAIN",
    "EHOSTUNREACH",
    "ENETUNREACH",
  ]);

  static scrubSql(sql: string): string {
    const out: string[] = [];
    let i = 0;
    const len = sql.length;

    while (i < len) {
      const ch = sql[i] ?? "";
      const next = sql[i + 1] ?? "";

      // Single-line comment: -- ... \n
      if (ch === "-" && next === "-") {
        let j = i + 2;
        while (j < len && sql[j] !== "\n") {
          j += 1;
        }
        out.push("-- [REDACTED_COMMENT]");
        i = j;
        continue;
      }

      // Block comment (supports PostgreSQL nested /* /* */ */)
      if (ch === "/" && next === "*") {
        let depth = 1;
        let j = i + 2;
        while (j < len && depth > 0) {
          if (sql[j] === "/" && sql[j + 1] === "*") {
            depth += 1;
            j += 2;
          } else if (sql[j] === "*" && sql[j + 1] === "/") {
            depth -= 1;
            j += 2;
          } else {
            j += 1;
          }
        }
        out.push("/* [REDACTED_COMMENT] */");
        i = j;
        continue;
      }

      // PostgreSQL dollar-quoted string: $$...$$ or $tag$...$tag$
      if (ch === "$") {
        const tagEnd = DriverTelemetryScrubber.#matchDollarTag(sql, i);
        if (tagEnd !== -1) {
          const tag = sql.slice(i, tagEnd + 1);
          const closeIdx = sql.indexOf(tag, tagEnd + 1);
          out.push("'[REDACTED_PARAM]'");
          i = closeIdx === -1 ? len : closeIdx + tag.length;
          continue;
        }
      }

      // Prefixed literals: E'...', X'...', B'...'
      if (
        (ch === "E" || ch === "e" || ch === "X" || ch === "x" || ch === "B" || ch === "b") &&
        next === "'" &&
        (i === 0 || !/[a-zA-Z0-9_$]/.test(sql[i - 1] ?? ""))
      ) {
        const isHexOrBit = ch === "X" || ch === "x" || ch === "B" || ch === "b";
        const endIdx = DriverTelemetryScrubber.#consumeSingleQuoted(sql, i + 1, true);
        out.push(isHexOrBit ? "[REDACTED_HEX]" : "'[REDACTED_PARAM]'");
        i = endIdx;
        continue;
      }

      // Standard single-quoted string with '' and \' escape support
      if (ch === "'") {
        const endIdx = DriverTelemetryScrubber.#consumeSingleQuoted(sql, i, true);
        out.push("'[REDACTED_PARAM]'");
        i = endIdx;
        continue;
      }

      // Double-quoted SQL identifier (preserve identifier intact)
      if (ch === '"') {
        let j = i + 1;
        while (j < len) {
          if (sql[j] === '"') {
            if (sql[j + 1] === '"') {
              j += 2;
              continue;
            }
            j += 1;
            break;
          }
          j += 1;
        }
        out.push(sql.slice(i, j));
        i = j;
        continue;
      }

      // Hex literal: 0x[0-9a-fA-F]+
      if (
        ch === "0" &&
        (next === "x" || next === "X") &&
        (i === 0 || !/[a-zA-Z0-9_$]/.test(sql[i - 1] ?? ""))
      ) {
        let j = i + 2;
        while (j < len && /[0-9a-fA-F]/.test(sql[j] ?? "")) {
          j += 1;
        }
        if (j > i + 2) {
          out.push("[REDACTED_HEX]");
          i = j;
          continue;
        }
      }

      // Numeric literals with >= 5 digits (outside identifiers and $N placeholders)
      if (ch >= "0" && ch <= "9" && (i === 0 || !/[a-zA-Z0-9_$]/.test(sql[i - 1] ?? ""))) {
        let j = i;
        while (j < len && (sql[j] ?? "") >= "0" && (sql[j] ?? "") <= "9") {
          j += 1;
        }
        const token = sql.slice(i, j);
        const followedByIdent = j < len && /[a-zA-Z_$]/.test(sql[j] ?? "");
        out.push(!followedByIdent && token.length >= 5 ? "[REDACTED_NUM]" : token);
        i = j;
        continue;
      }

      out.push(ch);
      i += 1;
    }

    return out.join("");
  }

  static scrubDsn(dsn: string): string {
    if (dsn.length === 0) {
      return dsn;
    }
    try {
      const parsed = new URL(dsn);
      const protocol = parsed.protocol;
      const host = parsed.host;
      const pathname = parsed.pathname;
      let authSegment = "";
      if (parsed.username.length > 0 && parsed.password.length > 0) {
        authSegment = `${parsed.username}:[REDACTED]@`;
      } else if (parsed.password.length > 0) {
        authSegment = `:[REDACTED]@`;
      } else if (parsed.username.length > 0) {
        authSegment = "[REDACTED]@";
      }

      const queryParts: string[] = [];
      for (const [key, val] of parsed.searchParams.entries()) {
        const scrubbedVal = DriverTelemetryScrubber.#SENSITIVE_DSN_PARAMS.has(key.toLowerCase())
          ? "[REDACTED]"
          : val;
        queryParts.push(
          `${encodeURIComponent(key)}=${scrubbedVal === "[REDACTED]" ? "[REDACTED]" : encodeURIComponent(scrubbedVal)}`,
        );
      }
      const queryStr = queryParts.length > 0 ? `?${queryParts.join("&")}` : "";
      const hashStr = parsed.hash.length > 0 ? "#[REDACTED]" : "";
      return `${protocol}//${authSegment}${host}${pathname}${queryStr}${hashStr}`;
    } catch {
      // Handle libpq key=value connection strings and malformed URIs with credentials
      return dsn
        .replaceAll(
          /([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^/@\s]+@)/g,
          (_full, scheme: string) => `${scheme}[REDACTED]@`,
        )
        .replaceAll(
          /\b(password|pass|pwd|secret|token|apikey|api_key|sslpassword)\s*=\s*(?:'(?:\\'|''|[^'])*'|\S+)/gi,
          (_full, key: string) => `${key}=[REDACTED]`,
        );
    }
  }

  static scrubBindParams(params: readonly unknown[]): readonly unknown[] {
    return params.map((param) => {
      if (param === null) {
        return null;
      }
      if (param === undefined) {
        return undefined;
      }
      if (typeof param === "string") {
        return "[REDACTED:string]";
      }
      if (typeof param === "number" || typeof param === "bigint") {
        return "[REDACTED:number]";
      }
      if (typeof param === "boolean") {
        return "[REDACTED:boolean]";
      }
      if (param instanceof Uint8Array) {
        return "[REDACTED:bytes]";
      }
      if (param instanceof Date) {
        return "[REDACTED:date]";
      }
      return "[REDACTED:object]";
    });
  }

  static classifyVendorError(error: unknown): PlatformFault {
    const chain = DriverTelemetryScrubber.#unwrapErrorChain(error);
    for (const candidate of chain) {
      const classified = DriverTelemetryScrubber.#classifySingleError(candidate);
      if (classified !== null) {
        return classified;
      }
    }
    return internalFault(undefined, "Storage driver operation failed.");
  }

  static #unwrapErrorChain(error: unknown): readonly unknown[] {
    const chain: unknown[] = [];
    const seen = new Set<unknown>();
    let current: unknown = error;
    while (current !== undefined && current !== null && chain.length < 10) {
      if (typeof current === "object") {
        if (seen.has(current)) {
          break;
        }
        seen.add(current);
      }
      chain.push(current);
      if (typeof current === "object" && "cause" in current) {
        current = Reflect.get(current, "cause");
      } else {
        break;
      }
    }
    return chain;
  }

  static #classifySingleError(error: unknown): PlatformFault | null {
    if (typeof error !== "object" || error === null) {
      return null;
    }

    const rawCode = "code" in error ? Reflect.get(error, "code") : undefined;
    let code = "";
    if (typeof rawCode === "string") {
      code = rawCode;
    } else if (typeof rawCode === "number") {
      code = String(rawCode);
    }
    const rawErrno = "errno" in error ? Reflect.get(error, "errno") : undefined;
    const errno = typeof rawErrno === "number" ? rawErrno : undefined;
    const rawMessage = "message" in error ? Reflect.get(error, "message") : undefined;
    const message = typeof rawMessage === "string" ? rawMessage : "";

    // Node network errors
    if (DriverTelemetryScrubber.#NETWORK_TRANSIENT_CODES.has(code)) {
      return transientFault(
        "TRANSIENT_NETWORK_ERROR",
        "Transient network connectivity error.",
        150,
      );
    }

    // PostgreSQL & MySQL constraint / syntax / concurrency / availability / auth errors
    if (code === "23505" || code === "ER_DUP_ENTRY" || errno === 1062) {
      return domainConflict("UNIQUE_CONSTRAINT_VIOLATION", "Resource already exists.");
    }
    if (
      code === "23503" ||
      code === "ER_NO_REFERENCED_ROW" ||
      code === "ER_NO_REFERENCED_ROW_2" ||
      code === "ER_ROW_IS_REFERENCED" ||
      code === "ER_ROW_IS_REFERENCED_2" ||
      errno === 1451 ||
      errno === 1452
    ) {
      return domainConflict(
        "FOREIGN_KEY_VIOLATION",
        "Referenced resource does not exist or is still referenced.",
      );
    }
    if (code === "23P01") {
      return domainConflict(
        "EXCLUSION_CONSTRAINT_VIOLATION",
        "Operation conflicts with an existing exclusion constraint.",
      );
    }
    if (code === "23502" || code === "ER_BAD_NULL_ERROR" || errno === 1048) {
      return validationFault(
        [{ path: "", code: "NOT_NULL_VIOLATION", message: "Required field cannot be null." }],
        "Not-null constraint violation.",
      );
    }
    if (code === "23514" || code === "ER_CHECK_CONSTRAINT_VIOLATED" || errno === 3819) {
      return validationFault(
        [
          {
            path: "",
            code: "CHECK_CONSTRAINT_VIOLATION",
            message: "Value violates check constraint.",
          },
        ],
        "Check constraint violation.",
      );
    }
    if (code === "22P02") {
      return validationFault(
        [
          {
            path: "",
            code: "INVALID_TEXT_REPRESENTATION",
            message: "Invalid input syntax for field type.",
          },
        ],
        "Invalid input syntax.",
      );
    }
    if (code === "40001") {
      return transientFault("SERIALIZATION_FAILURE", "Transient serialization conflict.", 100);
    }
    if (code === "40P01" || code === "ER_LOCK_DEADLOCK" || errno === 1213) {
      return transientFault("DEADLOCK_DETECTED", "Transient database deadlock.", 100);
    }
    if (code === "ER_LOCK_WAIT_TIMEOUT" || errno === 1205) {
      return transientFault("LOCK_WAIT_TIMEOUT", "Database lock wait timed out.", 100);
    }
    if (code === "57014") {
      return transientFault("QUERY_CANCELED", "Database query was canceled or timed out.", 100);
    }
    if (code === "53300" || code === "ER_CON_COUNT_ERROR" || errno === 1040) {
      return transientFault("TOO_MANY_CONNECTIONS", "Database connection limit reached.", 250);
    }
    if (code === "57P01" || code === "57P02" || code === "57P03") {
      return transientFault(
        "DATABASE_UNAVAILABLE",
        "Database server is shutting down or starting up.",
        500,
      );
    }
    if (
      (code.length === 5 && code.startsWith("08")) ||
      code === "PROTOCOL_CONNECTION_LOST" ||
      code === "CR_SERVER_GONE_ERROR" ||
      code === "CR_SERVER_LOST"
    ) {
      return transientFault("CONNECTION_EXCEPTION", "Database connection error.", 200);
    }
    if (
      code === "42501" ||
      code === "ER_ACCESS_DENIED_ERROR" ||
      code === "ER_DBACCESS_DENIED_ERROR" ||
      code === "ER_TABLEACCESS_DENIED_ERROR" ||
      errno === 1044 ||
      errno === 1045 ||
      errno === 1142
    ) {
      return authorizationFault("INSUFFICIENT_PRIVILEGE", "Insufficient database privileges.");
    }

    // Valkey / Redis reply errors (by code or leading reply keyword)
    const upperCode = code.toUpperCase();
    const firstWord = (message.trim().split(/\s+/)[0] ?? "").toUpperCase();
    const valkeyToken = upperCode.length > 0 ? upperCode : firstWord;

    if (valkeyToken === "LOADING" || firstWord === "LOADING") {
      return transientFault("VALKEY_LOADING", "Cache node is loading dataset into memory.", 250);
    }
    if (valkeyToken === "CLUSTERDOWN" || firstWord === "CLUSTERDOWN") {
      return transientFault("VALKEY_CLUSTERDOWN", "Cache cluster is currently unavailable.", 500);
    }
    if (valkeyToken === "READONLY" || firstWord === "READONLY") {
      return transientFault(
        "VALKEY_READONLY",
        "Cannot write against a read-only cache replica.",
        100,
      );
    }
    if (
      valkeyToken === "NOAUTH" ||
      firstWord === "NOAUTH" ||
      valkeyToken === "WRONGPASS" ||
      firstWord === "WRONGPASS" ||
      valkeyToken === "NOPERM" ||
      firstWord === "NOPERM"
    ) {
      return authorizationFault(
        "CACHE_AUTH_FAILED",
        "Cache authentication or authorization failed.",
      );
    }
    if (valkeyToken === "OOM" || firstWord === "OOM") {
      return transientFault("VALKEY_OOM", "Cache node exceeded configured maxmemory limit.", 500);
    }
    if (valkeyToken === "TRYAGAIN" || firstWord === "TRYAGAIN" || valkeyToken === "BUSY") {
      return transientFault("VALKEY_BUSY", "Cache node is temporarily busy.", 100);
    }

    // NATS broker errors
    if (
      upperCode === "TIMEOUT" ||
      upperCode === "503" ||
      upperCode === "NO_RESPONDERS" ||
      upperCode === "CONNECTION_CLOSED" ||
      upperCode === "CONNECTION_DRAINING" ||
      upperCode === "DISCONNECTED" ||
      upperCode === "CONNECTION_TIMEOUT"
    ) {
      return transientFault("BROKER_UNAVAILABLE", "Message broker temporarily unavailable.", 200);
    }
    if (
      upperCode === "AUTHORIZATION_VIOLATION" ||
      upperCode === "AUTHENTICATION_EXPIRED" ||
      upperCode === "PERMISSIONS_VIOLATION"
    ) {
      return authorizationFault("BROKER_AUTH_FAILED", "Message broker authorization failed.");
    }
    if (upperCode === "MAX_PAYLOAD_EXCEEDED" || upperCode === "BAD_SUBJECT") {
      return validationFault(
        [
          {
            path: "",
            code: "BROKER_INVALID_MESSAGE",
            message: "Broker rejected invalid subject or oversized payload.",
          },
        ],
        "Invalid broker message.",
      );
    }

    return null;
  }

  static #matchDollarTag(sql: string, start: number): number {
    if (sql[start] !== "$") {
      return -1;
    }
    if (sql[start + 1] === "$") {
      return start + 1;
    }
    const first = sql[start + 1] ?? "";
    if (!/[a-zA-Z_]/.test(first)) {
      return -1;
    }
    let j = start + 2;
    while (j < sql.length && /[a-zA-Z0-9_]/.test(sql[j] ?? "")) {
      j += 1;
    }
    return sql[j] === "$" ? j : -1;
  }

  static #consumeSingleQuoted(
    sql: string,
    quoteStart: number,
    allowBackslashEscape: boolean,
  ): number {
    let j = quoteStart + 1;
    const len = sql.length;
    while (j < len) {
      const c = sql[j];
      if (allowBackslashEscape && c === "\\") {
        j += 2;
        continue;
      }
      if (c === "'") {
        if (sql[j + 1] === "'") {
          j += 2;
          continue;
        }
        return j + 1;
      }
      j += 1;
    }
    return len;
  }
}
