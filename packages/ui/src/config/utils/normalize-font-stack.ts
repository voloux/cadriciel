const CSS_IDENTIFIER = /^-?[A-Za-z_ -￿][\w\- -￿]*$/u;

function splitOutsideQuotes(entry: string): readonly string[] {
  const parts: string[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  for (const char of entry) {
    if (quote !== null) {
      if (char === quote) {
        quote = null;
      }
      current += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      current += char;
    } else if (char === "(") {
      depth += 1;
      current += char;
    } else if (char === ")") {
      depth = Math.max(0, depth - 1);
      current += char;
    } else if (char === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts;
}

function isQuoted(name: string): boolean {
  const first = name.charAt(0);
  return name.length >= 2 && (first === '"' || first === "'") && name.endsWith(first);
}

function normalizeFamilyName(rawName: string): string {
  const name = rawName.trim().replaceAll(/\s+/gu, " ");
  if (name === "" || isQuoted(name) || name.includes("(")) {
    return name;
  }
  const isIdentifierSequence = name.split(" ").every((token) => CSS_IDENTIFIER.test(token));
  if (isIdentifierSequence) {
    return name;
  }
  return `"${name.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

/**
 * Normalizes a font-family stack so that joining it with `", "` always yields a valid CSS
 * `font-family` value. Family names that are not a sequence of CSS identifiers (for example `Source
 * Sans 3` or `Exo 2`, whose numeric tokens invalidate the whole declaration when left unquoted) are
 * wrapped in double quotes. Generic keywords, already-quoted names, and functional values such as
 * `var(--font-inter)` pass through untouched, and entries that contain a whole comma-separated
 * stack are split into individual families.
 */
export function normalizeFontStack(stack: readonly string[]): readonly string[] {
  const families: string[] = [];
  for (const entry of stack) {
    for (const part of splitOutsideQuotes(entry)) {
      const family = normalizeFamilyName(part);
      if (family !== "" && !families.includes(family)) {
        families.push(family);
      }
    }
  }
  return families;
}
