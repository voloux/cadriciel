import type { ParsedColorInput } from "../types/parsed_color_input.js";

/**
 * Reads the CSS colors that a configuration may contain: hexadecimal ones, `rgb()`, `hsl()`, and
 * `oklch()`. As in CSS, letters may have any case, `.5` needs no leading zero, a channel may be
 * `none`, and a value beyond its range counts as the end of the range.
 */
export class ColorInputParser {
  static readonly #HEX = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/u;
  static readonly #COMMAS =
    /^(rgb|hsl)a?\(\s*([^\s,/()]+)(?:\s*,\s*|\s+)([^\s,/()]+)(?:\s*,\s*|\s+)([^\s,/()]+)(?:\s*[,/]\s*([^\s,/()]+))?\s*\)$/u;
  static readonly #SPACES =
    /^(oklch)\(\s*([^\s,/()]+)\s+([^\s,/()]+)\s+([^\s,/()]+)(?:\s*\/\s*([^\s,/()]+))?\s*\)$/u;
  static readonly #VALUE = /^([+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?)(%|deg|grad|rad|turn)?$/u;
  static readonly #DEGREES: Readonly<Record<string, number>> = {
    deg: 1,
    grad: 0.9,
    rad: 180 / Math.PI,
    turn: 360,
  };

  /** Returns `undefined` for a text that is no color, or one in another notation. */
  static parse(input: string): ParsedColorInput | undefined {
    const text = input.trim().toLowerCase();
    if (ColorInputParser.#HEX.test(text)) {
      return ColorInputParser.#parseHex(text.slice(1));
    }
    const [, space, first, second, third, opacity = "1"] =
      ColorInputParser.#COMMAS.exec(text) ?? ColorInputParser.#SPACES.exec(text) ?? [];
    if (space === undefined || first === undefined || second === undefined || third === undefined) {
      return undefined;
    }
    const channels = ColorInputParser.#readChannels(space, first, second, third);
    const alpha = ColorInputParser.#readAmount(opacity, 1);
    return channels === undefined || alpha === undefined ? undefined : { ...channels, alpha };
  }

  static #readChannels(
    space: string,
    first: string,
    second: string,
    third: string,
  ): Pick<ParsedColorInput, "channels" | "space"> | undefined {
    if (space === "rgb") {
      const red = ColorInputParser.#readAmount(first, 255);
      const green = ColorInputParser.#readAmount(second, 255);
      const blue = ColorInputParser.#readAmount(third, 255);
      return red === undefined || green === undefined || blue === undefined
        ? undefined
        : { space, channels: [red, green, blue] };
    }
    if (space === "hsl") {
      const hue = ColorInputParser.#readAngle(first);
      const saturation = ColorInputParser.#readAmount(second, 100);
      const lightness = ColorInputParser.#readAmount(third, 100);
      return hue === undefined || saturation === undefined || lightness === undefined
        ? undefined
        : { space, channels: [hue, saturation, lightness] };
    }
    const lightness = ColorInputParser.#readAmount(first, 1);
    const chroma = ColorInputParser.#readAmount(second, 0.4, Number.POSITIVE_INFINITY);
    const hue = ColorInputParser.#readAngle(third);
    return lightness === undefined || chroma === undefined || hue === undefined
      ? undefined
      : { space: "oklch", channels: [lightness, chroma, hue] };
  }

  /** A number or a percentage of `whole`, limited to the range from zero to `max`. */
  static #readAmount(value: string, whole: number, max: number = whole): number | undefined {
    if (value === "none") {
      return 0;
    }
    const [, amount, unit] = ColorInputParser.#VALUE.exec(value) ?? [];
    if (amount === undefined || (unit !== undefined && unit !== "%")) {
      return undefined;
    }
    const number = unit === "%" ? (Number(amount) / 100) * whole : Number(amount);
    return Math.max(0, Math.min(max, number));
  }

  /** An angle in degrees, from 0 up to 360. */
  static #readAngle(value: string): number | undefined {
    if (value === "none") {
      return 0;
    }
    const [, amount, unit = "deg"] = ColorInputParser.#VALUE.exec(value) ?? [];
    const degrees = ColorInputParser.#DEGREES[unit];
    return amount === undefined || degrees === undefined
      ? undefined
      : (((Number(amount) * degrees) % 360) + 360) % 360;
  }

  static #parseHex(digits: string): ParsedColorInput {
    const long = digits.length < 6 ? digits.replaceAll(/./gu, "$&$&") : digits;
    const read = (start: number): number => Number.parseInt(long.slice(start, start + 2), 16);
    return {
      space: "rgb",
      channels: [read(0), read(2), read(4)],
      alpha: long.length === 8 ? read(6) / 255 : 1,
    };
  }
}
