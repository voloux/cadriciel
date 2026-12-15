export function resolveAxisLock(options: {
  readonly dx: number;
  readonly dy: number;
  readonly activationDistancePx?: number | undefined;
  readonly currentLock?: "none" | "horizontal" | "vertical" | undefined;
}): "none" | "horizontal" | "vertical" {
  if (options.currentLock !== undefined && options.currentLock !== "none") {
    return options.currentLock;
  }

  const activationDistancePx = Math.max(0, options.activationDistancePx ?? 6);
  const distance = Math.hypot(options.dx, options.dy);
  if (distance < activationDistancePx || distance === 0) {
    return "none";
  }

  if (Math.abs(options.dx) >= Math.abs(options.dy)) {
    return "horizontal";
  }
  return "vertical";
}
