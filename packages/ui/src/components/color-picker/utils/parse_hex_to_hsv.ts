import type { ColorHsv } from "../types/color_hsv.js";

export function parseHexToHsv(hex: string): ColorHsv {
  const clean = hex.trim().replace(/^#/, "");
  let r = 0;
  let g = 0;
  let b = 0;
  if (clean.length === 3 || clean.length === 4) {
    r = Number.parseInt((clean[0] ?? "0").repeat(2), 16) / 255;
    g = Number.parseInt((clean[1] ?? "0").repeat(2), 16) / 255;
    b = Number.parseInt((clean[2] ?? "0").repeat(2), 16) / 255;
  } else if (clean.length >= 6) {
    r = Number.parseInt(clean.slice(0, 2), 16) / 255;
    g = Number.parseInt(clean.slice(2, 4), 16) / 255;
    b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  }
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta > 0) {
    if (max === r) {
      h = 60 * (((g - b) / delta) % 6);
    } else if (max === g) {
      h = 60 * ((b - r) / delta + 2);
    } else {
      h = 60 * ((r - g) / delta + 4);
    }
  }
  if (h < 0) {
    h += 360;
  }
  const s = max === 0 ? 0 : delta / max;
  return { h, s, v: max };
}
