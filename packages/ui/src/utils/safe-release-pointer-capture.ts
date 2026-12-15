interface PointerReleaseTarget {
  readonly hasPointerCapture?: ((pointerId: number) => boolean) | undefined;
  readonly releasePointerCapture?: ((pointerId: number) => void) | undefined;
}

function hasReleasePointerCapture(value: unknown): value is PointerReleaseTarget {
  return (
    typeof value === "object" &&
    value !== null &&
    "releasePointerCapture" in value &&
    typeof value.releasePointerCapture === "function"
  );
}

export function safeReleasePointerCapture(target: unknown, pointerId: number | undefined): void {
  if (pointerId === undefined || !hasReleasePointerCapture(target)) {
    return;
  }
  try {
    if (typeof target.hasPointerCapture === "function" && !target.hasPointerCapture(pointerId)) {
      return;
    }
    target.releasePointerCapture?.(pointerId);
  } catch {
    // Ignore NotFoundError when capture was already implicitly released
  }
}
