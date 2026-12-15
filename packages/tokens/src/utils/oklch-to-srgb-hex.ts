import { oklchToRgb } from "./oklch-to-rgb.js";

import type { OklchColor } from "../types/oklch-color.js";

function toHexByte(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, "0");
}

export function oklchToSrgbHex(color: OklchColor): string {
  const rgb = oklchToRgb(color);
  const base = `#${toHexByte(rgb.r)}${toHexByte(rgb.g)}${toHexByte(rgb.b)}`;
  if (rgb.alpha >= 0.999) {
    return base;
  }
  return `${base}${toHexByte(rgb.alpha * 255)}`;
}
