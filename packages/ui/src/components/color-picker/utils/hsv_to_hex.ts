import { hsvToRgb } from "./hsv_to_rgb.js";

export function hsvToHex(h: number, s: number, v: number, alpha?: number): string {
  const channels: number[] = [...hsvToRgb(h, s, v)];
  if (alpha !== undefined && alpha < 1) {
    channels.push(alpha * 255);
  }
  const bytes = channels.map((channel) =>
    Math.max(0, Math.min(255, Math.round(channel)))
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${bytes.join("")}`;
}
