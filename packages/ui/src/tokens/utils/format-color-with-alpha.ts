import { oklchToRgb } from "./oklch-to-rgb.js";

import type { OklchColor } from "../types/oklch-color.js";

export function formatColorWithAlpha(color: OklchColor, alpha: number): string {
  const rgb = oklchToRgb(color);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Number(clamped.toFixed(3))})`;
}
