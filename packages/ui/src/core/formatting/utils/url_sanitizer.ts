/**
 * Sanitizes URLs before assigning them to anchor `href` attributes or passing them to external
 * handlers (`Linking.openURL`, `shell.openExternal`). Blocks `javascript:`, `vbscript:`, and
 * untrusted `data:` URI schemes by default while preserving relative paths, fragment links, and
 * allowlisted protocols.
 */
export class UrlSanitizer {
  static readonly DEFAULT_ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set([
    "http:",
    "https:",
    "mailto:",
    "tel:",
  ]);

  static readonly #SCHEME_PREFIX = /^([a-zA-Z][a-zA-Z0-9+.-]*):/u;

  static sanitizeHref(
    rawHref: string | undefined,
    allowedProtocols?: readonly string[],
  ): string | undefined {
    if (rawHref === undefined) {
      return undefined;
    }
    const trimmed = rawHref.trim();
    if (trimmed.length === 0) {
      return undefined;
    }
    const compact = UrlSanitizer.#stripControlsAndWhitespace(trimmed);
    if (
      compact.startsWith("/") ||
      compact.startsWith("./") ||
      compact.startsWith("../") ||
      compact.startsWith("#") ||
      compact.startsWith("?")
    ) {
      return trimmed;
    }

    const match = UrlSanitizer.#SCHEME_PREFIX.exec(compact);
    if (match === null) {
      return trimmed;
    }

    const protocol = `${(match[1] ?? "").toLowerCase()}:`;
    const allowSet =
      allowedProtocols !== undefined
        ? new Set(
            allowedProtocols.map((entry) =>
              entry.endsWith(":") ? entry.toLowerCase() : `${entry.toLowerCase()}:`,
            ),
          )
        : UrlSanitizer.DEFAULT_ALLOWED_PROTOCOLS;

    if (!allowSet.has(protocol)) {
      return undefined;
    }
    return trimmed;
  }

  static isSafeHref(rawHref: string | undefined, allowedProtocols?: readonly string[]): boolean {
    if (rawHref === undefined || rawHref.trim().length === 0) {
      return false;
    }
    return UrlSanitizer.sanitizeHref(rawHref, allowedProtocols) !== undefined;
  }

  static #stripControlsAndWhitespace(input: string): string {
    let result = "";
    for (const ch of input) {
      const code = ch.codePointAt(0) ?? 0;
      if (code <= 31 || code === 127 || /\s/u.test(ch)) {
        continue;
      }
      result += ch;
    }
    return result;
  }
}
