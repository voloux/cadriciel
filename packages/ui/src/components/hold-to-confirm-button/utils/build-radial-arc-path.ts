export function buildRadialArcPath(progress: number, radius: number, center: number): string {
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped <= 0) {
    return "";
  }
  if (clamped >= 0.999) {
    return [
      `M ${center} ${center - radius}`,
      `A ${radius} ${radius} 0 1 1 ${center - 0.01} ${center - radius}`,
      "Z",
    ].join(" ");
  }

  const angleRad = clamped * 2 * Math.PI - Math.PI / 2;
  const endX = center + radius * Math.cos(angleRad);
  const endY = center + radius * Math.sin(angleRad);
  const largeArcFlag = clamped > 0.5 ? 1 : 0;

  return `M ${center} ${center - radius} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${endX.toFixed(2)} ${endY.toFixed(2)}`;
}
