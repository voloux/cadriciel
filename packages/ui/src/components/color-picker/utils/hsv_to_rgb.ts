/** Red, green, and blue from 0 to 255. Rounding them would blur the hue of dark and pale colors. */
export function hsvToRgb(h: number, s: number, v: number): readonly [number, number, number] {
  const normalizedH = ((h % 360) + 360) % 360;
  const clampedS = Math.max(0, Math.min(1, s));
  const clampedV = Math.max(0, Math.min(1, v));
  const c = clampedV * clampedS;
  const x = c * (1 - Math.abs(((normalizedH / 60) % 2) - 1));
  const m = clampedV - c;
  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;
  if (normalizedH < 60) {
    rPrime = c;
    gPrime = x;
  } else if (normalizedH < 120) {
    rPrime = x;
    gPrime = c;
  } else if (normalizedH < 180) {
    gPrime = c;
    bPrime = x;
  } else if (normalizedH < 240) {
    gPrime = x;
    bPrime = c;
  } else if (normalizedH < 300) {
    rPrime = x;
    bPrime = c;
  } else {
    rPrime = c;
    bPrime = x;
  }
  return [(rPrime + m) * 255, (gPrime + m) * 255, (bPrime + m) * 255];
}
