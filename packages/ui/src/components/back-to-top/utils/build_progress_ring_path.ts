export function buildProgressRingPath(
  cx: number,
  cy: number,
  radius: number,
  progress: number,
): string {
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped <= 0) {
    return "";
  }

  const startY = cy - radius;
  if (clamped >= 1) {
    const bottomY = cy + radius;
    return `M ${String(cx)} ${String(startY)} A ${String(radius)} ${String(radius)} 0 1 1 ${String(cx)} ${String(bottomY)} A ${String(radius)} ${String(radius)} 0 1 1 ${String(cx)} ${String(startY)}`;
  }

  const angle = clamped * Math.PI * 2 - Math.PI / 2;
  const endX = Number((cx + radius * Math.cos(angle)).toFixed(2));
  const endY = Number((cy + radius * Math.sin(angle)).toFixed(2));
  const largeArcFlag = clamped > 0.5 ? 1 : 0;

  return `M ${String(cx)} ${String(startY)} A ${String(radius)} ${String(radius)} 0 ${String(largeArcFlag)} 1 ${String(endX)} ${String(endY)}`;
}
