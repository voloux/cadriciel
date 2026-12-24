import { NativeTextStyleResolver } from "./native_text_style_resolver.js";

import type { NativeViewport } from "../types/native_viewport.js";

/**
 * Reads CSS lengths that depend on the size of the window, such as `50vh` and `calc(100dvh -
 * 48px)`, which React Native does not know.
 */
export class NativeLengthResolver {
  static readonly #WIDTH = "--vx-viewport-width";
  static readonly #HEIGHT = "--vx-viewport-height";
  static readonly #FUNCTION = /^(calc|min|max)\((.*)\)$/iu;
  static readonly #VIEWPORT_LENGTH = /^(-?\d+(?:\.\d+)?)(?:[dsl]?(v[whib])|(vmin|vmax))$/iu;

  /** The size of the window in the `variables` that every native style resolver takes. */
  static buildVariables(viewport: NativeViewport): Readonly<Record<string, string>> {
    return {
      [NativeLengthResolver.#WIDTH]: String(viewport.width),
      [NativeLengthResolver.#HEIGHT]: String(viewport.height),
    };
  }

  /**
   * The length in pixels, or `undefined` when only the layout can tell it. `min()` and `max()`
   * leave out parts of that kind: `min(100%, 84vw)` is `84vw`.
   */
  static resolve(
    value: string,
    variables: Readonly<Record<string, string>> = {},
  ): number | undefined {
    const trimmed = value.trim();
    const match = NativeLengthResolver.#FUNCTION.exec(trimmed);
    if (match === null) {
      return NativeLengthResolver.#readTerm(trimmed, variables);
    }
    const [, name = "", content = ""] = match;
    if (name.toLowerCase() === "calc") {
      return NativeLengthResolver.#addUp(content, variables);
    }
    const parts = NativeLengthResolver.#split(content, ",")
      .map((part) => NativeLengthResolver.resolve(part, variables))
      .filter((part) => part !== undefined);
    if (parts.length === 0) {
      return undefined;
    }
    return name.toLowerCase() === "min" ? Math.min(...parts) : Math.max(...parts);
  }

  static #addUp(content: string, variables: Readonly<Record<string, string>>): number | undefined {
    let total = 0;
    let sign = 1;
    for (const token of NativeLengthResolver.#split(content, " ")) {
      if (token === "+" || token === "-") {
        sign = token === "+" ? 1 : -1;
        continue;
      }
      const length = NativeLengthResolver.resolve(token, variables);
      if (length === undefined) {
        return undefined;
      }
      total += sign * length;
    }
    return total;
  }

  static #readTerm(text: string, variables: Readonly<Record<string, string>>): number | undefined {
    const match = NativeLengthResolver.#VIEWPORT_LENGTH.exec(text);
    if (match === null) {
      return NativeTextStyleResolver.parsePixels(text);
    }
    const width = Number(variables[NativeLengthResolver.#WIDTH]);
    const height = Number(variables[NativeLengthResolver.#HEIGHT]);
    const sizes: Readonly<Record<string, number>> = {
      vw: width,
      vi: width,
      vh: height,
      vb: height,
      vmin: Math.min(width, height),
      vmax: Math.max(width, height),
    };
    const size = sizes[(match[2] ?? match[3] ?? "").toLowerCase()];
    return size === undefined || !Number.isFinite(size)
      ? undefined
      : (size * Number(match[1])) / 100;
  }

  /** Splits at a separator that is not inside parentheses. */
  static #split(text: string, separator: "," | " "): readonly string[] {
    const parts: string[] = [];
    let current = "";
    let depth = 0;
    for (const char of text) {
      if (char === separator && depth === 0) {
        parts.push(current);
        current = "";
        continue;
      }
      if (char === "(") {
        depth += 1;
      } else if (char === ")") {
        depth -= 1;
      }
      current += char;
    }
    return [...parts, current].map((part) => part.trim()).filter((part) => part.length > 0);
  }

  resolve(value: string, variables?: Readonly<Record<string, string>>): number | undefined {
    return NativeLengthResolver.resolve(value, variables);
  }
}
