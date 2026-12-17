import type { RichTextDocument } from "../types/rich_text_document.js";

/**
 * Computes the displayed number for every ordered list item. Numbering restarts whenever the list
 * is interrupted by a non-list block, a different list type at the same depth, or a shallower item,
 * which mirrors how nested `<ol>` elements count.
 */
export class RichTextListNumbering {
  static compute(document: RichTextDocument): readonly number[] {
    const numbers: number[] = [];
    const counters: number[] = [];
    const kinds: string[] = [];
    for (const block of document.blocks) {
      const isList = block.type === "bullet" || block.type === "ordered" || block.type === "task";
      if (!isList) {
        counters.length = 0;
        kinds.length = 0;
        numbers.push(0);
        continue;
      }
      counters.length = Math.min(counters.length, block.indent + 1);
      kinds.length = Math.min(kinds.length, block.indent + 1);
      if (kinds[block.indent] !== block.type) {
        counters[block.indent] = 0;
        kinds[block.indent] = block.type;
      }
      const next = (counters[block.indent] ?? 0) + 1;
      counters[block.indent] = next;
      numbers.push(block.type === "ordered" ? next : 0);
    }
    return numbers;
  }
}
