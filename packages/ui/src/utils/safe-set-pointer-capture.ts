interface PointerCaptureTarget {
  readonly setPointerCapture?: ((pointerId: number) => void) | undefined;
}

function hasSetPointerCapture(value: unknown): value is PointerCaptureTarget {
  return (
    typeof value === "object" &&
    value !== null &&
    "setPointerCapture" in value &&
    typeof value.setPointerCapture === "function"
  );
}

export function safeSetPointerCapture(target: unknown, pointerId: number | undefined): void {
  if (pointerId === undefined || !hasSetPointerCapture(target)) {
    return;
  }
  try {
    target.setPointerCapture?.(pointerId);
  } catch {
    // Ignore DOMException on synthetic or already-released pointers
  }
}
