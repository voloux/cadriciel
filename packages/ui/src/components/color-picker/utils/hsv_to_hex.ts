export function hsvToHex(h: number, s: number, v: number, alpha?: number): string {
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
  const rByte = Math.max(0, Math.min(255, Math.round((rPrime + m) * 255)))
    .toString(16)
    .padStart(2, "0");
  const gByte = Math.max(0, Math.min(255, Math.round((gPrime + m) * 255)))
    .toString(16)
    .padStart(2, "0");
  const bByte = Math.max(0, Math.min(255, Math.round((bPrime + m) * 255)))
    .toString(16)
    .padStart(2, "0");
  const baseHex = `#${rByte}${gByte}${bByte}`;
  if (alpha !== undefined && alpha < 1) {
    const aByte = Math.max(0, Math.min(255, Math.round(alpha * 255)))
      .toString(16)
      .padStart(2, "0");
    return `${baseHex}${aByte}`;
  }
  return baseHex;
}
