import type { RichTextFormat } from "../types/rich-text-format.js";

export function applyRichTextFormat(
  content: string,
  format: RichTextFormat,
  stripSlashTrigger?: boolean,
): string {
  let base = content;
  if (stripSlashTrigger === true) {
    const slashIndex = base.lastIndexOf("/");
    if (slashIndex !== -1) {
      base = base.slice(0, slashIndex);
    }
  }

  const trimmedEnd = base.trimEnd();
  const needsNewline = trimmedEnd.length > 0 && !base.endsWith("\n");
  const separator = needsNewline ? "\n" : "";

  if (format === "bold") {
    const inlineSep = base.length > 0 && !base.endsWith(" ") && !base.endsWith("\n") ? " " : "";
    return `${base}${inlineSep}**bold**`;
  }
  if (format === "italic") {
    const inlineSep = base.length > 0 && !base.endsWith(" ") && !base.endsWith("\n") ? " " : "";
    return `${base}${inlineSep}*italic*`;
  }
  if (format === "code") {
    const inlineSep = base.length > 0 && !base.endsWith(" ") && !base.endsWith("\n") ? " " : "";
    return `${base}${inlineSep}\`code\``;
  }
  if (format === "heading") {
    return `${trimmedEnd}${separator}## Heading`;
  }
  return `${trimmedEnd}${separator}- List item`;
}
