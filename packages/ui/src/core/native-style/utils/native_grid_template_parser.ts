import type { NativeGridTemplate } from "../types/native_grid_template.js";
import type { NativeGridTrack } from "../types/native_grid_track.js";

/** Reads `grid-template-columns` for React Native, which lays out with flex boxes only. */
export class NativeGridTemplateParser {
  static readonly #ROOT_FONT_SIZE = 16;
  static readonly #CONTENT_TRACK = /^(?:auto|min-content|max-content|fit-content\(.*\))$/i;
  static readonly #LENGTH = /^(\d*\.?\d+)(px|rem|fr|%)?$/i;
  static readonly #REPEAT = /^repeat\(\s*([^,]+),(.+)\)$/is;
  static readonly #MINMAX = /^minmax\((.+)\)$/is;
  static readonly #MIN = /^min\((.+)\)$/is;

  /** `undefined` for templates it cannot read: the items then simply follow each other. */
  static parse(template: string | undefined): NativeGridTemplate | undefined {
    if (template === undefined) {
      return undefined;
    }
    const tracks: NativeGridTrack[] = [];
    const parts = NativeGridTemplateParser.#split(template, /\s/).filter(
      (part) => !part.startsWith("["),
    );
    for (const part of parts) {
      const repeat = NativeGridTemplateParser.#REPEAT.exec(part);
      const count = repeat?.[1]?.trim();
      const repeated = repeat?.[2]?.trim();
      if (count === undefined || repeated === undefined) {
        const track = NativeGridTemplateParser.#parseTrack(part);
        if (track === undefined) {
          return undefined;
        }
        tracks.push(track);
      } else if (count === "auto-fit" || count === "auto-fill") {
        return parts.length === 1
          ? NativeGridTemplateParser.#parseAutoRepeat(repeated, count === "auto-fit")
          : undefined;
      } else {
        const inner = NativeGridTemplateParser.parse(repeated);
        const times = Number(count);
        if (inner === undefined || !Number.isInteger(times) || times < 1) {
          return undefined;
        }
        for (let index = 0; index < times; index += 1) {
          tracks.push(...inner.tracks);
        }
      }
    }
    return tracks.length > 0 ? { tracks } : undefined;
  }

  /** The number of grid columns an item covers, from its `grid-column`. */
  static parseSpan(gridColumn: unknown, columnCount: number): number {
    if (typeof gridColumn !== "string") {
      return 1;
    }
    const [start = "", end = ""] = gridColumn.split("/").map((part) => part.trim());
    const span = /^span\s+(\d+)$/i.exec(end.length > 0 ? end : start)?.[1];
    if (span !== undefined) {
      return Math.min(columnCount, Math.max(1, Number(span)));
    }
    const from = Number(start);
    const to = Number(end);
    if (end.length === 0 || !Number.isInteger(from) || !Number.isInteger(to)) {
      return 1;
    }
    const lastLine = to < 0 ? columnCount + 2 + to : to;
    return Math.min(columnCount, Math.max(1, lastLine - from));
  }

  static #parseAutoRepeat(
    track: string,
    collapsesEmptyTracks: boolean,
  ): NativeGridTemplate | undefined {
    const bounds = NativeGridTemplateParser.#MINMAX.exec(track)?.[1];
    const smallest = bounds === undefined ? track : NativeGridTemplateParser.#split(bounds, /,/)[0];
    const candidates = NativeGridTemplateParser.#split(
      NativeGridTemplateParser.#MIN.exec(smallest ?? "")?.[1] ?? smallest ?? "",
      /,/,
    );
    for (const candidate of candidates) {
      const parsed = NativeGridTemplateParser.#parseTrack(candidate);
      if (parsed?.kind === "fixed" && parsed.value > 0) {
        return {
          tracks: [{ kind: "flex", value: 1 }],
          minColumnWidth: parsed.value,
          collapsesEmptyTracks,
        };
      }
    }
    return undefined;
  }

  static #parseTrack(track: string): NativeGridTrack | undefined {
    const bounds = NativeGridTemplateParser.#MINMAX.exec(track)?.[1];
    if (bounds !== undefined) {
      const [smallest, largest] = NativeGridTemplateParser.#split(bounds, /,/).map((bound) =>
        NativeGridTemplateParser.#parseTrack(bound),
      );
      return smallest?.kind === "fixed" &&
        largest?.kind === "fixed" &&
        smallest.value < largest.value
        ? { ...largest, minimum: smallest.value }
        : largest;
    }
    if (NativeGridTemplateParser.#CONTENT_TRACK.test(track)) {
      return { kind: "content", value: 0 };
    }
    const length = NativeGridTemplateParser.#LENGTH.exec(track);
    if (length === null) {
      return undefined;
    }
    const value = Number(length[1]);
    switch (length[2]?.toLowerCase()) {
      case "fr": {
        return { kind: "flex", value };
      }
      case "%": {
        return { kind: "percent", value };
      }
      case "rem": {
        return { kind: "fixed", value: value * NativeGridTemplateParser.#ROOT_FONT_SIZE };
      }
      default: {
        return { kind: "fixed", value };
      }
    }
  }

  /** Splits at a separator, but not inside parentheses. */
  static #split(value: string, separator: RegExp): readonly string[] {
    const parts: string[] = [];
    let depth = 0;
    let current = "";
    for (const character of value) {
      if (character === "(") {
        depth += 1;
      } else if (character === ")") {
        depth -= 1;
      }
      if (depth === 0 && separator.test(character)) {
        parts.push(current.trim());
        current = "";
      } else {
        current += character;
      }
    }
    parts.push(current.trim());
    return parts.filter((part) => part.length > 0);
  }
}
