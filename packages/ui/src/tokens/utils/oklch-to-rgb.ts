import type { OklchColor } from "../types/oklch-color.js";
import type { RgbColor } from "../types/rgb-color.js";

function linearToSrgb(channel: number): number {
  return channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;
}

function oklchToLinearRgb(l: number, c: number, h: number): readonly [number, number, number] {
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

function isInSrgbGamut(rgb: readonly [number, number, number]): boolean {
  const [r, g, b] = rgb;
  return r >= -0.0005 && r <= 1.0005 && g >= -0.0005 && g <= 1.0005 && b >= -0.0005 && b <= 1.0005;
}

export function oklchToRgb(color: OklchColor): RgbColor {
  const clampedL = Math.max(0, Math.min(1, color.l));
  let low = 0;
  let high = Math.max(0, color.c);
  let rgb = oklchToLinearRgb(clampedL, high, color.h);

  if (!isInSrgbGamut(rgb)) {
    for (let step = 0; step < 16; step += 1) {
      const mid = (low + high) / 2;
      const candidate = oklchToLinearRgb(clampedL, mid, color.h);
      if (isInSrgbGamut(candidate)) {
        low = mid;
      } else {
        high = mid;
      }
    }
    rgb = oklchToLinearRgb(clampedL, low, color.h);
  }

  return {
    r: Math.round(Math.max(0, Math.min(1, linearToSrgb(rgb[0]))) * 255),
    g: Math.round(Math.max(0, Math.min(1, linearToSrgb(rgb[1]))) * 255),
    b: Math.round(Math.max(0, Math.min(1, linearToSrgb(rgb[2]))) * 255),
    alpha: Math.max(0, Math.min(1, color.alpha)),
  };
}
