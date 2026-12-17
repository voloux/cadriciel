export function buildRadialArcPath(progress: number, radius: number, center: number): string {
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped <= 0) {
    return "";
  }
  if (clamped >= 0.999) {
    return [
      `M ${String(center)} ${String(center - radius)}`,
      `A ${String(radius)} ${String(radius)} 0 1 1 ${String(center - 0.01)} ${String(center - radius)}`,
      "Z",
    ].join(" ");
  }

  const angleRad = clamped * 2 * Math.PI - Math.PI / 2;
  const endX = center + radius * Math.cos(angleRad);
  const endY = center + radius * Math.sin(angleRad);
  const largeArcFlag = clamped > 0.5 ? 1 : 0;

  return `M ${String(center)} ${String(center - radius)} A ${String(radius)} ${String(radius)} 0 ${String(largeArcFlag)} 1 ${endX.toFixed(2)} ${endY.toFixed(2)}`;
}
