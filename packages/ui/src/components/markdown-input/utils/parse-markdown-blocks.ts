import type { MarkdownBlock } from "../types/markdown-block.js";

export function parseMarkdownBlocks(source: string): readonly MarkdownBlock[] {
  const lines = source.split(/\r?\n/);
  const blocks: MarkdownBlock[] = [];
  let inCodeFence = false;
  let codeLines: string[] = [];
  let blockIndex = 0;

  const pushBlock = (kind: MarkdownBlock["kind"], text: string, level?: number): void => {
    blockIndex += 1;
    blocks.push({ id: `md-block-${String(blockIndex)}`, kind, level, text });
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      if (inCodeFence) {
        pushBlock("code-block", codeLines.join("\n"));
        codeLines = [];
        inCodeFence = false;
      } else {
        inCodeFence = true;
      }
      continue;
    }

    if (inCodeFence) {
      codeLines.push(line);
      continue;
    }

    if (trimmed.length === 0) {
      continue;
    }

    if (trimmed.startsWith("### ")) {
      pushBlock("heading", trimmed.slice(4), 3);
      continue;
    }
    if (trimmed.startsWith("## ")) {
      pushBlock("heading", trimmed.slice(3), 2);
      continue;
    }
    if (trimmed.startsWith("# ")) {
      pushBlock("heading", trimmed.slice(2), 1);
      continue;
    }
    if (trimmed.startsWith("> ")) {
      pushBlock("blockquote", trimmed.slice(2));
      continue;
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      pushBlock("list-item", trimmed.slice(2));
      continue;
    }

    pushBlock("paragraph", trimmed);
  }

  if (inCodeFence && codeLines.length > 0) {
    pushBlock("code-block", codeLines.join("\n"));
  }

  return blocks;
}
