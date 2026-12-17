/**
 * Validates and normalizes link targets. Only navigable, inert schemes survive: `javascript:`,
 * `data:`, `vbscript:`, and every other scheme are rejected so that pasted or imported content can
 * never smuggle executable URLs into rendered anchors.
 */
export class RichTextLinkSanitizer {
  static readonly ALLOWED_SCHEMES: readonly string[] = ["http:", "https:", "mailto:", "tel:"];

  static readonly #SCHEME_PATTERN = /^([a-z][a-z\d+.-]*):/iu;
  static readonly #CONTROL_CHARS = /[\p{Cc}\s]+/gu;
  static readonly #EMAIL_PATTERN = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/u;
  static readonly #DOMAIN_PATTERN =
    /^(?:www\.)?[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?(?:\.[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?)*\.[\p{L}]{2,63}(?::\d{2,5})?(?:[/?#]\S*)?$/u;
  static readonly #URL_TOKEN = /^(?:https?:\/\/|www\.)[^\s<]+$/iu;
  static readonly #TRAILING_PUNCTUATION = /[.,;:!?'")\]}*_~]+$/u;

  /** Returns a safe href, or `undefined` when the value is empty or uses a blocked scheme. */
  static sanitize(href: string | null | undefined): string | undefined {
    if (href === null || href === undefined) {
      return undefined;
    }
    const trimmed = href.trim();
    if (trimmed.length === 0) {
      return undefined;
    }
    // Browsers ignore embedded whitespace and control characters when resolving schemes
    // ("java\nscript:"), so the scheme check must run on the collapsed value.
    const collapsed = trimmed.replaceAll(RichTextLinkSanitizer.#CONTROL_CHARS, "");
    const schemeMatch = RichTextLinkSanitizer.#SCHEME_PATTERN.exec(collapsed);
    if (schemeMatch !== null) {
      const scheme = `${(schemeMatch[1] ?? "").toLowerCase()}:`;
      if (!RichTextLinkSanitizer.ALLOWED_SCHEMES.includes(scheme)) {
        // "localhost:3000" and "example.com:8080/path" look like schemes but are hosts.
        if (
          RichTextLinkSanitizer.#DOMAIN_PATTERN.test(collapsed) ||
          /^localhost:\d/iu.test(collapsed)
        ) {
          return `https://${collapsed}`;
        }
        return undefined;
      }
      return trimmed;
    }
    // Scheme-less values are relative references ("/docs", "#intro", "page.html") and inert.
    return trimmed;
  }

  /** Normalizes free-form user input from a link dialog ("example.com" → "https://example.com"). */
  static normalizeUserInput(input: string): string | undefined {
    const trimmed = input.trim();
    if (trimmed.length === 0) {
      return undefined;
    }
    if (RichTextLinkSanitizer.#SCHEME_PATTERN.test(trimmed) && !/^localhost:/iu.test(trimmed)) {
      return RichTextLinkSanitizer.sanitize(trimmed);
    }
    if (RichTextLinkSanitizer.#EMAIL_PATTERN.test(trimmed)) {
      return `mailto:${trimmed}`;
    }
    if (
      RichTextLinkSanitizer.#DOMAIN_PATTERN.test(trimmed) ||
      /^localhost(?::\d+)?(?:[/?#]|$)/iu.test(trimmed)
    ) {
      return `https://${trimmed}`;
    }
    return RichTextLinkSanitizer.sanitize(trimmed);
  }

  /** Whether a whitespace-delimited token typed by the user should become an autolink. */
  static isAutolinkCandidate(token: string): boolean {
    return RichTextLinkSanitizer.#URL_TOKEN.test(token);
  }

  /** Splits trailing sentence punctuation off a detected URL ("site.com)." → "site.com"). */
  static trimUrlToken(token: string): string {
    let result = token.replace(RichTextLinkSanitizer.#TRAILING_PUNCTUATION, "");
    // Keep a closing parenthesis when the URL itself contains the matching opener.
    if (token.length > result.length && token.charAt(result.length) === ")") {
      const opens = result.split("(").length - 1;
      const closes = result.split(")").length - 1;
      if (opens > closes) {
        result += ")";
      }
    }
    return result;
  }

  static hrefForAutolink(token: string): string | undefined {
    const href = /^www\./iu.test(token) ? `https://${token}` : token;
    return RichTextLinkSanitizer.sanitize(href);
  }
}
