import { ColorInputParser } from "@voloux/ui/config";

import type { OklchColor } from "../types/oklch_color.js";
import type { RgbColor } from "../types/rgb_color.js";

export class OklchColorModel {
  readonly l: number;
  readonly c: number;
  readonly h: number;
  readonly alpha: number;

  constructor(color: OklchColor) {
    this.l = color.l;
    this.c = color.c;
    this.h = color.h;
    this.alpha = color.alpha;
  }

  static fromString(input: string): OklchColorModel {
    return new OklchColorModel(OklchColorModel.parseToOklch(input));
  }

  static parseToOklch(input: string): OklchColor {
    const color = ColorInputParser.parse(input);
    if (color === undefined) {
      throw new TypeError(`Unsupported color string "${input}".`);
    }
    const [first, second, third] = color.channels;
    const { alpha, space } = color;
    if (space === "oklch") {
      return { l: first, c: second, h: third, alpha };
    }
    return OklchColorModel.#rgbToOklch(
      space === "rgb"
        ? { r: first, g: second, b: third, alpha }
        : OklchColorModel.#parseHslToRgb(first, second, third, alpha),
    );
  }

  static oklchToRgb(color: OklchColor): RgbColor {
    const clampedL = Math.max(0, Math.min(1, color.l));
    let low = 0;
    let high = Math.max(0, color.c);
    let rgb = OklchColorModel.#oklchToLinearRgb(clampedL, high, color.h);

    if (!OklchColorModel.#isInSrgbGamut(rgb)) {
      for (let step = 0; step < 16; step += 1) {
        const mid = (low + high) / 2;
        const candidate = OklchColorModel.#oklchToLinearRgb(clampedL, mid, color.h);
        if (OklchColorModel.#isInSrgbGamut(candidate)) {
          low = mid;
        } else {
          high = mid;
        }
      }
      rgb = OklchColorModel.#oklchToLinearRgb(clampedL, low, color.h);
    }

    return {
      r: Math.round(Math.max(0, Math.min(1, OklchColorModel.#linearToSrgb(rgb[0]))) * 255),
      g: Math.round(Math.max(0, Math.min(1, OklchColorModel.#linearToSrgb(rgb[1]))) * 255),
      b: Math.round(Math.max(0, Math.min(1, OklchColorModel.#linearToSrgb(rgb[2]))) * 255),
      alpha: Math.max(0, Math.min(1, color.alpha)),
    };
  }

  static oklchToSrgbHex(color: OklchColor): string {
    const rgb = OklchColorModel.oklchToRgb(color);
    const base = `#${OklchColorModel.#toHexByte(rgb.r)}${OklchColorModel.#toHexByte(rgb.g)}${OklchColorModel.#toHexByte(rgb.b)}`;
    if (rgb.alpha >= 0.999) {
      return base;
    }
    return `${base}${OklchColorModel.#toHexByte(rgb.alpha * 255)}`;
  }

  static formatWithAlpha(color: OklchColor, alpha: number): string {
    const rgb = OklchColorModel.oklchToRgb(color);
    const clamped = Math.max(0, Math.min(1, alpha));
    return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Number(clamped.toFixed(3))})`;
  }

  static formatOklchCss(color: OklchColor): string {
    const l = Number(Math.max(0, Math.min(1, color.l)).toFixed(4));
    const c = Number(Math.max(0, color.c).toFixed(4));
    const h = Number((((color.h % 360) + 360) % 360).toFixed(2));
    const alpha = Number(Math.max(0, Math.min(1, color.alpha)).toFixed(3));
    return alpha >= 0.999 ? `oklch(${l} ${c} ${h})` : `oklch(${l} ${c} ${h} / ${alpha})`;
  }

  static oklchToDisplayP3Css(color: OklchColor): string {
    const clampedL = Math.max(0, Math.min(1, color.l));
    let low = 0;
    let high = Math.max(0, color.c);
    let p3 = OklchColorModel.#oklchToLinearP3(clampedL, high, color.h);

    if (!OklchColorModel.#isInUnitGamut(p3)) {
      for (let step = 0; step < 16; step += 1) {
        const mid = (low + high) / 2;
        const candidate = OklchColorModel.#oklchToLinearP3(clampedL, mid, color.h);
        if (OklchColorModel.#isInUnitGamut(candidate)) {
          low = mid;
        } else {
          high = mid;
        }
      }
      p3 = OklchColorModel.#oklchToLinearP3(clampedL, low, color.h);
    }

    const r = Number(Math.max(0, Math.min(1, OklchColorModel.#linearToSrgb(p3[0]))).toFixed(4));
    const g = Number(Math.max(0, Math.min(1, OklchColorModel.#linearToSrgb(p3[1]))).toFixed(4));
    const b = Number(Math.max(0, Math.min(1, OklchColorModel.#linearToSrgb(p3[2]))).toFixed(4));
    const alpha = Number(Math.max(0, Math.min(1, color.alpha)).toFixed(3));
    return alpha >= 0.999
      ? `color(display-p3 ${r} ${g} ${b})`
      : `color(display-p3 ${r} ${g} ${b} / ${alpha})`;
  }

  /**
   * Perceptual distance between two colors (Euclidean distance in OKLab, about 0.02 is just
   * visible).
   */
  static computeDeltaE(first: OklchColor, second: OklchColor): number {
    const firstRad = (first.h * Math.PI) / 180;
    const secondRad = (second.h * Math.PI) / 180;
    return Math.hypot(
      first.l - second.l,
      first.c * Math.cos(firstRad) - second.c * Math.cos(secondRad),
      first.c * Math.sin(firstRad) - second.c * Math.sin(secondRad),
    );
  }

  /** Flattens a translucent color onto an opaque backdrop, the way a browser paints it. */
  static compositeOver(color: string, backdropHex: string): string {
    const front = OklchColorModel.oklchToRgb(OklchColorModel.parseToOklch(color));
    const back = OklchColorModel.oklchToRgb(OklchColorModel.parseToOklch(backdropHex));
    const mix = (over: number, under: number): string =>
      OklchColorModel.#toHexByte(over * front.alpha + under * (1 - front.alpha));
    return `#${mix(front.r, back.r)}${mix(front.g, back.g)}${mix(front.b, back.b)}`;
  }

  static #srgbToLinear(channel: number): number {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }

  static #rgbToOklch(rgb: RgbColor): OklchColor {
    const r = OklchColorModel.#srgbToLinear(rgb.r);
    const g = OklchColorModel.#srgbToLinear(rgb.g);
    const b = OklchColorModel.#srgbToLinear(rgb.b);

    const lComp = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const mComp = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const sComp = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

    const l = 0.2104542553 * lComp + 0.793617785 * mComp - 0.0040720468 * sComp;
    const a = 1.9779984951 * lComp - 2.428592205 * mComp + 0.4505937099 * sComp;
    const bVal = 0.0259040371 * lComp + 0.7827717662 * mComp - 0.808675766 * sComp;

    const c = Math.hypot(a, bVal);
    const rawH = (Math.atan2(bVal, a) * 180) / Math.PI;
    const h = rawH < 0 ? rawH + 360 : rawH;
    return { l: Math.max(0, Math.min(1, l)), c, h, alpha: rgb.alpha };
  }

  static #parseHslToRgb(h: number, sPercent: number, lPercent: number, alpha: number): RgbColor {
    const s = sPercent / 100;
    const l = lPercent / 100;
    const chroma = (1 - Math.abs(2 * l - 1)) * s;
    const normalizedH = ((h % 360) + 360) % 360;
    const x = chroma * (1 - Math.abs(((normalizedH / 60) % 2) - 1));
    const m = l - chroma / 2;
    let r1 = 0;
    let g1 = 0;
    let b1 = 0;
    if (normalizedH < 60) {
      r1 = chroma;
      g1 = x;
    } else if (normalizedH < 120) {
      r1 = x;
      g1 = chroma;
    } else if (normalizedH < 180) {
      g1 = chroma;
      b1 = x;
    } else if (normalizedH < 240) {
      g1 = x;
      b1 = chroma;
    } else if (normalizedH < 300) {
      r1 = x;
      b1 = chroma;
    } else {
      r1 = chroma;
      b1 = x;
    }
    return {
      r: Math.round((r1 + m) * 255),
      g: Math.round((g1 + m) * 255),
      b: Math.round((b1 + m) * 255),
      alpha,
    };
  }

  static #linearToSrgb(channel: number): number {
    return channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;
  }

  static #oklchToLinearRgb(l: number, c: number, h: number): readonly [number, number, number] {
    const rad = (h * Math.PI) / 180;
    const a = c * Math.cos(rad);
    const b = c * Math.sin(rad);

    const lComp = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const mComp = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const sComp = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

    const r = 4.0767416621 * lComp - 3.3077115913 * mComp + 0.2309699292 * sComp;
    const g = -1.2684380046 * lComp + 2.6097574011 * mComp - 0.3413193965 * sComp;
    const bOut = -0.0041960863 * lComp - 0.7034186147 * mComp + 1.707614701 * sComp;
    return [r, g, bOut];
  }

  static #isInSrgbGamut(rgb: readonly [number, number, number]): boolean {
    return OklchColorModel.#isInUnitGamut(rgb);
  }

  static #isInUnitGamut(channels: readonly [number, number, number]): boolean {
    const [r, g, b] = channels;
    return (
      r >= -0.0005 && r <= 1.0005 && g >= -0.0005 && g <= 1.0005 && b >= -0.0005 && b <= 1.0005
    );
  }

  static #oklchToLinearP3(l: number, c: number, h: number): readonly [number, number, number] {
    const [sr, sg, sb] = OklchColorModel.#oklchToLinearRgb(l, c, h);
    // Linear sRGB -> Linear Display-P3 (D65)
    const pr = 0.8224619687 * sr + 0.1775380313 * sg;
    const pg = 0.0331941989 * sr + 0.9668058011 * sg;
    const pb = 0.0170826307 * sr + 0.0723974407 * sg + 0.9105199286 * sb;
    return [pr, pg, pb];
  }

  static #toHexByte(value: number): string {
    return Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, "0");
  }

  toOklch(): OklchColor {
    return { l: this.l, c: this.c, h: this.h, alpha: this.alpha };
  }

  toRgb(): RgbColor {
    return OklchColorModel.oklchToRgb(this);
  }

  toSrgbHex(): string {
    return OklchColorModel.oklchToSrgbHex(this);
  }

  formatWithAlpha(alpha: number): string {
    return OklchColorModel.formatWithAlpha(this, alpha);
  }
}
