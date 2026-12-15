import type { CodeLineItem } from "../types/code-line-item.js";

export function parseCodeLines(
  code: string,
  options?: {
    readonly highlightLines?: readonly number[] | undefined;
    readonly addedLines?: readonly number[] | undefined;
    readonly removedLines?: readonly number[] | undefined;
  },
): readonly CodeLineItem[] {
  const highlightSet = new Set(options?.highlightLines ?? []);
  const addedSet = new Set(options?.addedLines ?? []);
  const removedSet = new Set(options?.removedLines ?? []);

  const rawLines = code.split(/\r?\n/);
  const result: CodeLineItem[] = [];

  let lineNumber = 1;
  for (const text of rawLines) {
    let kind: CodeLineItem["kind"] = "normal";
    if (addedSet.has(lineNumber)) {
      kind = "added";
    } else if (removedSet.has(lineNumber)) {
      kind = "removed";
    } else if (highlightSet.has(lineNumber)) {
      kind = "highlight";
    }

    result.push({ key: `line-${String(lineNumber)}`, number: lineNumber, text, kind });
    lineNumber += 1;
  }

  return result;
}
