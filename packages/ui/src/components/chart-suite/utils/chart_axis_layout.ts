import type { ChartAxisEntry } from "../types/chart_axis_entry.js";
import type { ChartAxisLabel } from "../types/chart_axis_label.js";
import type { ChartMark } from "../types/chart_mark.js";
import type { ChartTickEntry } from "../types/chart_tick_entry.js";

/**
 * Places the labels of an axis under or beside what they name, and leaves out those that would run
 * into each other. Texts are not measured, as servers and React Native could not do that in time:
 * their width is estimated on the safe side.
 */
export class ChartAxisLayout {
  /** Longer labels wrap or are shortened, so that a long name does not cost others their place. */
  static readonly #MAX_WIDTH_EM = 5;

  /** The ticks whose labels have room above each other. The lowest one always stays. */
  static pickTicks(
    ticks: readonly ChartTickEntry[],
    labelHeight: number,
  ): readonly ChartTickEntry[] {
    const last = ticks.at(-1);
    const beforeLast = ticks.at(-2);
    if (last === undefined || beforeLast === undefined) {
      return ticks;
    }
    const distance = Math.max(1, last.y - beforeLast.y);
    const every = Math.ceil((labelHeight + 2) / distance);
    return ticks.filter((_tick, index) => (ticks.length - 1 - index) % every === 0);
  }

  static resolveLabels(options: {
    readonly labels: readonly string[];
    readonly marks: readonly ChartMark[];
    readonly width: number;
    readonly fontSize: number;
    /** Points of a scatter chart have no even distance, so labels are left out one by one. */
    readonly isUneven: boolean;
  }): readonly ChartAxisLabel[] {
    const { labels, marks, width, fontSize, isUneven } = options;
    const gap = fontSize * 0.6;
    const entries: ChartAxisEntry[] = marks.map((mark, index) => {
      const text = labels[index] ?? "";
      return { index, text, x: mark.x, room: ChartAxisLayout.#estimateRoom(text) * fontSize };
    });
    entries.sort((a, b) => a.x - b.x);
    const shown = isUneven
      ? ChartAxisLayout.#pickOneByOne(entries, gap)
      : ChartAxisLayout.#pickEvenly(entries, gap);

    let end = 0;
    return shown.map((entry, position) => {
      const before = shown[position - 1];
      const after = shown[position + 1];
      const reach =
        (Math.min(
          before === undefined ? Number.POSITIVE_INFINITY : entry.x - before.x,
          after === undefined ? Number.POSITIVE_INFINITY : after.x - entry.x,
          width * 2,
        ) -
          gap) /
        2;
      // Labels stay inside the chart. One that does not fit around its mark there leans on the edge.
      const side = Math.min(reach, entry.x, width - entry.x);
      const isCentered = entry.room <= side * 2;
      const left = isCentered ? entry.x - side : Math.max(0, entry.x - reach);
      const right = isCentered ? entry.x + side : Math.min(width, entry.x + reach);
      const edge = entry.x < width / 2 ? "left" : "right";
      const isBesideEdge = left <= 0 || right >= width;
      const label: ChartAxisLabel = {
        index: entry.index,
        text: entry.text,
        offset: left - end,
        width: Math.max(0, right - left),
        align: isCentered || !isBesideEdge ? "center" : edge,
        lines: /\s/u.test(entry.text.trim()) ? 2 : 1,
      };
      end = right;
      return label;
    });
  }

  static #pickEvenly(entries: readonly ChartAxisEntry[], gap: number): readonly ChartAxisEntry[] {
    for (let every = 1; every < entries.length; every += 1) {
      const shown = entries.filter((_entry, position) => position % every === 0);
      if (
        shown.every((entry, position) => ChartAxisLayout.#fits(shown[position - 1], entry, gap))
      ) {
        return shown;
      }
    }
    return entries.slice(0, 1);
  }

  static #pickOneByOne(entries: readonly ChartAxisEntry[], gap: number): readonly ChartAxisEntry[] {
    const shown: ChartAxisEntry[] = [];
    for (const entry of entries) {
      if (ChartAxisLayout.#fits(shown.at(-1), entry, gap)) {
        shown.push(entry);
      }
    }
    return shown;
  }

  static #fits(before: ChartAxisEntry | undefined, entry: ChartAxisEntry, gap: number): boolean {
    return before === undefined || entry.x - before.x >= (before.room + entry.room) / 2 + gap;
  }

  /** The room in which a label can be read, on one line or, with several words, on two. */
  static #estimateRoom(text: string): number {
    const total = ChartAxisLayout.#estimateWidth(text);
    if (total <= ChartAxisLayout.#MAX_WIDTH_EM) {
      return total;
    }
    const longestWord = text
      .split(/\s+/u)
      .reduce((longest, word) => Math.max(longest, ChartAxisLayout.#estimateWidth(word)), 0);
    return Math.min(ChartAxisLayout.#MAX_WIDTH_EM, Math.max(longestWord, total * 0.6));
  }

  /** In multiples of the text size. Chinese, Japanese, and Korean signs fill a whole square. */
  static #estimateWidth(text: string): number {
    let width = 0;
    for (const sign of text) {
      width += (sign.codePointAt(0) ?? 0) >= 0x11_00 ? 1 : 0.6;
    }
    return width;
  }
}
