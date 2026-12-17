import { createAgentError } from "../factories/create_agent_error.js";
import { err } from "../factories/err.js";
import { ok } from "../factories/ok.js";

import type { AgentPlatformError } from "../types/agent_platform_error.js";
import type { Result } from "../types/result.js";

export class AgentSpecYamlParser {
  static parse(source: string): Result<Readonly<Record<string, unknown>>, AgentPlatformError> {
    const trimmed = source.trim();
    if (trimmed.length === 0) {
      return err(createAgentError("VALIDATION_ERROR", "Manifest input is empty."));
    }
    if (trimmed.startsWith("{")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
          return err(createAgentError("VALIDATION_ERROR", "JSON manifest must be an object."));
        }
        return ok({ ...parsed });
      } catch (error) {
        return err(
          createAgentError(
            "VALIDATION_ERROR",
            `Invalid JSON manifest: ${error instanceof Error ? error.message : String(error)}`,
          ),
        );
      }
    }

    const lines = AgentSpecYamlParser.#preprocessLines(source);
    if (lines.length === 0) {
      return err(createAgentError("VALIDATION_ERROR", "YAML manifest contains no content."));
    }
    try {
      const result = AgentSpecYamlParser.#parseMapping(lines, 0, lines[0]?.indent ?? 0);
      return ok(result.value);
    } catch (error) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          `Invalid YAML manifest: ${error instanceof Error ? error.message : String(error)}`,
        ),
      );
    }
  }

  static #preprocessLines(
    source: string,
  ): ReadonlyArray<{ readonly indent: number; readonly text: string; readonly lineNo: number }> {
    const rawLines = source.replaceAll("\r\n", "\n").split("\n");
    const out: Array<{ readonly indent: number; readonly text: string; readonly lineNo: number }> =
      [];
    for (let idx = 0; idx < rawLines.length; idx += 1) {
      const raw = rawLines[idx] ?? "";
      const stripped = AgentSpecYamlParser.#stripComment(raw);
      const trimmedEnd = stripped.trimEnd();
      if (trimmedEnd.trim().length === 0) {
        continue;
      }
      if (trimmedEnd.trim() === "---") {
        continue;
      }
      const indent = trimmedEnd.length - trimmedEnd.trimStart().length;
      out.push({ indent, text: trimmedEnd.trimStart(), lineNo: idx + 1 });
    }
    return out;
  }

  static #stripComment(line: string): string {
    let inSingle = false;
    let inDouble = false;
    for (let idx = 0; idx < line.length; idx += 1) {
      const ch = line[idx];
      if (ch === "'" && !inDouble) {
        inSingle = !inSingle;
      } else if (ch === '"' && !inSingle && line[idx - 1] !== "\\") {
        inDouble = !inDouble;
      } else if (ch === "#" && !inSingle && !inDouble) {
        if (idx === 0 || line[idx - 1] === " " || line[idx - 1] === "\t") {
          return line.slice(0, idx);
        }
      }
    }
    return line;
  }

  static #parseMapping(
    lines: ReadonlyArray<{
      readonly indent: number;
      readonly text: string;
      readonly lineNo: number;
    }>,
    startIndex: number,
    baseIndent: number,
  ): { readonly value: Record<string, unknown>; readonly nextIndex: number } {
    const obj: Record<string, unknown> = {};
    let idx = startIndex;

    while (idx < lines.length) {
      const line = lines[idx];
      if (line === undefined || line.indent < baseIndent) {
        break;
      }
      if (line.indent > baseIndent) {
        throw new Error(`Unexpected indentation at line ${line.lineNo}.`);
      }
      if (line.text.startsWith("- ")) {
        break;
      }

      const colonIdx = AgentSpecYamlParser.#findKeySeparator(line.text);
      if (colonIdx === -1) {
        throw new Error(`Expected key: value pair at line ${line.lineNo}.`);
      }
      const key = AgentSpecYamlParser.#unquoteKey(line.text.slice(0, colonIdx).trim());
      const rest = line.text.slice(colonIdx + 1).trim();

      if (rest.length > 0) {
        obj[key] = AgentSpecYamlParser.#parseScalarOrInline(rest);
        idx += 1;
        continue;
      }

      const nextLine = lines[idx + 1];
      if (nextLine === undefined || nextLine.indent <= baseIndent) {
        obj[key] = null;
        idx += 1;
        continue;
      }

      if (nextLine.text.startsWith("- ") || nextLine.text === "-") {
        const seq = AgentSpecYamlParser.#parseSequence(lines, idx + 1, nextLine.indent);
        obj[key] = seq.value;
        idx = seq.nextIndex;
      } else {
        const child = AgentSpecYamlParser.#parseMapping(lines, idx + 1, nextLine.indent);
        obj[key] = child.value;
        idx = child.nextIndex;
      }
    }

    return { value: obj, nextIndex: idx };
  }

  static #parseSequence(
    lines: ReadonlyArray<{
      readonly indent: number;
      readonly text: string;
      readonly lineNo: number;
    }>,
    startIndex: number,
    baseIndent: number,
  ): { readonly value: unknown[]; readonly nextIndex: number } {
    const items: unknown[] = [];
    let idx = startIndex;

    while (idx < lines.length) {
      const line = lines[idx];
      if (line === undefined || line.indent < baseIndent) {
        break;
      }
      if (line.indent > baseIndent || (!line.text.startsWith("- ") && line.text !== "-")) {
        break;
      }

      const afterDash = line.text === "-" ? "" : line.text.slice(2).trim();
      if (afterDash.length === 0) {
        const nextLine = lines[idx + 1];
        if (nextLine === undefined || nextLine.indent <= baseIndent) {
          items.push(null);
          idx += 1;
        } else if (nextLine.text.startsWith("- ")) {
          const nestedSeq = AgentSpecYamlParser.#parseSequence(lines, idx + 1, nextLine.indent);
          items.push(nestedSeq.value);
          idx = nestedSeq.nextIndex;
        } else {
          const nestedMap = AgentSpecYamlParser.#parseMapping(lines, idx + 1, nextLine.indent);
          items.push(nestedMap.value);
          idx = nestedMap.nextIndex;
        }
        continue;
      }

      const colonIdx = AgentSpecYamlParser.#findKeySeparator(afterDash);
      if (colonIdx !== -1) {
        const itemObj: Record<string, unknown> = {};
        const key = AgentSpecYamlParser.#unquoteKey(afterDash.slice(0, colonIdx).trim());
        const rest = afterDash.slice(colonIdx + 1).trim();
        const itemIndent = baseIndent + 2;

        if (rest.length > 0) {
          itemObj[key] = AgentSpecYamlParser.#parseScalarOrInline(rest);
          idx += 1;
        } else {
          const nestedLine = lines[idx + 1];
          if (nestedLine !== undefined && nestedLine.indent > itemIndent) {
            if (nestedLine.text.startsWith("- ")) {
              const nestedSeq = AgentSpecYamlParser.#parseSequence(
                lines,
                idx + 1,
                nestedLine.indent,
              );
              itemObj[key] = nestedSeq.value;
              idx = nestedSeq.nextIndex;
            } else {
              const nestedMap = AgentSpecYamlParser.#parseMapping(
                lines,
                idx + 1,
                nestedLine.indent,
              );
              itemObj[key] = nestedMap.value;
              idx = nestedMap.nextIndex;
            }
          } else {
            itemObj[key] = null;
            idx += 1;
          }
        }

        const nextLine = lines[idx];
        if (nextLine !== undefined && nextLine.indent > baseIndent) {
          const siblingMap = AgentSpecYamlParser.#parseMapping(lines, idx, nextLine.indent);
          Object.assign(itemObj, siblingMap.value);
          idx = siblingMap.nextIndex;
        }

        items.push(itemObj);
        continue;
      }

      items.push(AgentSpecYamlParser.#parseScalarOrInline(afterDash));
      idx += 1;
    }

    return { value: items, nextIndex: idx };
  }

  static #findKeySeparator(text: string): number {
    let inSingle = false;
    let inDouble = false;
    for (let idx = 0; idx < text.length; idx += 1) {
      const ch = text[idx];
      if (ch === "'" && !inDouble) {
        inSingle = !inSingle;
      } else if (ch === '"' && !inSingle && text[idx - 1] !== "\\") {
        inDouble = !inDouble;
      } else if (ch === ":" && !inSingle && !inDouble) {
        const next = text[idx + 1];
        if (next === undefined || next === " " || next === "\t") {
          return idx;
        }
      }
    }
    return -1;
  }

  static #unquoteKey(raw: string): string {
    if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
      return raw.slice(1, -1);
    }
    return raw;
  }

  static #parseScalarOrInline(raw: string): unknown {
    if (raw.startsWith("[") && raw.endsWith("]")) {
      const inner = raw.slice(1, -1).trim();
      if (inner.length === 0) {
        return [];
      }
      return AgentSpecYamlParser.#splitInlineItems(inner).map((item) =>
        AgentSpecYamlParser.#parseScalarOrInline(item.trim()),
      );
    }
    if (raw.startsWith("{") && raw.endsWith("}")) {
      const inner = raw.slice(1, -1).trim();
      if (inner.length === 0) {
        return {};
      }
      const obj: Record<string, unknown> = {};
      for (const entry of AgentSpecYamlParser.#splitInlineItems(inner)) {
        const sep = AgentSpecYamlParser.#findKeySeparator(entry);
        if (sep !== -1) {
          const key = AgentSpecYamlParser.#unquoteKey(entry.slice(0, sep).trim());
          obj[key] = AgentSpecYamlParser.#parseScalarOrInline(entry.slice(sep + 1).trim());
        }
      }
      return obj;
    }
    if (raw.startsWith('"') && raw.endsWith('"')) {
      return raw.slice(1, -1).replaceAll('\\"', '"').replaceAll("\\n", "\n");
    }
    if (raw.startsWith("'") && raw.endsWith("'")) {
      return raw.slice(1, -1).replaceAll("''", "'");
    }
    if (raw === "true") {
      return true;
    }
    if (raw === "false") {
      return false;
    }
    if (raw === "null" || raw === "~") {
      return null;
    }
    if (/^-?\d+(?:\.\d+)?$/.test(raw)) {
      const num = Number(raw);
      if (Number.isFinite(num)) {
        return num;
      }
    }
    return raw;
  }

  static #splitInlineItems(inner: string): string[] {
    const parts: string[] = [];
    let current = "";
    let inSingle = false;
    let inDouble = false;
    let depth = 0;

    for (let idx = 0; idx < inner.length; idx += 1) {
      const ch = inner[idx] ?? "";
      if (ch === "'" && !inDouble) {
        inSingle = !inSingle;
      } else if (ch === '"' && !inSingle && inner[idx - 1] !== "\\") {
        inDouble = !inDouble;
      } else if (!inSingle && !inDouble) {
        if (ch === "[" || ch === "{") {
          depth += 1;
        } else if (ch === "]" || ch === "}") {
          depth -= 1;
        } else if (ch === "," && depth === 0) {
          parts.push(current);
          current = "";
          continue;
        }
      }
      current += ch;
    }
    if (current.trim().length > 0) {
      parts.push(current);
    }
    return parts;
  }
}
