import type { OklchColor } from "../types/oklch-color.js";
import type { RgbColor } from "../types/rgb-color.js";

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function rgbToOklch(rgb: RgbColor): OklchColor {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);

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

function parseHexToRgb(hex: string): RgbColor {
  const clean = hex.slice(1);
  if (clean.length === 3 || clean.length === 4) {
    const r = Number.parseInt(`${clean[0] ?? "0"}${clean[0] ?? "0"}`, 16);
    const g = Number.parseInt(`${clean[1] ?? "0"}${clean[1] ?? "0"}`, 16);
    const b = Number.parseInt(`${clean[2] ?? "0"}${clean[2] ?? "0"}`, 16);
    const aHex = clean.length === 4 ? `${clean[3] ?? "f"}${clean[3] ?? "f"}` : "ff";
    return { r, g, b, alpha: Number.parseInt(aHex, 16) / 255 };
  }
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const alpha = clean.length === 8 ? Number.parseInt(clean.slice(6, 8), 16) / 255 : 1;
  return { r, g, b, alpha };
}

function parseHslToRgb(h: number, sPercent: number, lPercent: number, alpha: number): RgbColor {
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

export function parseColorToOklch(input: string): OklchColor {
  const trimmed = input.trim();
  if (trimmed.startsWith("#")) {
    return rgbToOklch(parseHexToRgb(trimmed));
  }

  const oklchMatch =
    /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+(-?[\d.]+)(?:deg)?\s*(?:\/\s*([\d.]+)(%?))?\s*\)$/.exec(
      trimmed,
    );
  if (oklchMatch !== null) {
    const rawL = Number.parseFloat(oklchMatch[1] ?? "0.5");
    const l = oklchMatch[2] === "%" ? rawL / 100 : rawL;
    const c = Number.parseFloat(oklchMatch[3] ?? "0");
    const rawH = Number.parseFloat(oklchMatch[4] ?? "0");
    const h = ((rawH % 360) + 360) % 360;
    const rawA = oklchMatch[5] !== undefined ? Number.parseFloat(oklchMatch[5]) : 1;
    const alpha = oklchMatch[6] === "%" ? rawA / 100 : rawA;
    return {
      l: Math.max(0, Math.min(1, l)),
      c: Math.max(0, c),
      h,
      alpha: Math.max(0, Math.min(1, alpha)),
    };
  }

  const rgbMatch =
    /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(
      trimmed,
    );
  if (rgbMatch !== null) {
    const r = Number.parseFloat(rgbMatch[1] ?? "0");
    const g = Number.parseFloat(rgbMatch[2] ?? "0");
    const b = Number.parseFloat(rgbMatch[3] ?? "0");
    const rawA = rgbMatch[4] !== undefined ? Number.parseFloat(rgbMatch[4]) : 1;
    const alpha = rgbMatch[5] === "%" ? rawA / 100 : rawA;
    return rgbToOklch({ r, g, b, alpha });
  }

  const hslMatch =
    /^hsla?\(\s*(-?[\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(
      trimmed,
    );
  if (hslMatch !== null) {
    const h = Number.parseFloat(hslMatch[1] ?? "0");
    const s = Number.parseFloat(hslMatch[2] ?? "0");
    const l = Number.parseFloat(hslMatch[3] ?? "50");
    const rawA = hslMatch[4] !== undefined ? Number.parseFloat(hslMatch[4]) : 1;
    const alpha = hslMatch[5] === "%" ? rawA / 100 : rawA;
    return rgbToOklch(parseHslToRgb(h, s, l, alpha));
  }

  throw new TypeError(`Unsupported color string "${input}".`);
}
