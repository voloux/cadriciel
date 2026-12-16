function isHostDocument(value: Document | null | undefined): value is Document {
  return value !== undefined && value !== null;
}

function getHostDocument(): Document | undefined {
  if ("document" in globalThis && isHostDocument(globalThis.document)) {
    return globalThis.document;
  }
  return undefined;
}

/**
 * Reports the release (`pointerup` / `pointercancel`) of a pointer that is tracked without pointer
 * capture, wherever on the page it happens. `onRelease` runs one task later so the tracking
 * element's own handler sees the event first when the event reaches it. Returns a disposer that
 * stops watching; the watch also ends by itself once `onRelease` ran.
 */
export function watchPointerRelease(pointerId: number, onRelease: () => void): () => void {
  const hostDocument = getHostDocument();
  if (hostDocument === undefined) {
    return (): void => undefined;
  }

  let timer: ReturnType<typeof setTimeout> | null = null;

  const handleRelease = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId || timer !== null) {
      return;
    }
    timer = setTimeout(() => {
      timer = null;
      hostDocument.removeEventListener("pointerup", handleRelease, true);
      hostDocument.removeEventListener("pointercancel", handleRelease, true);
      onRelease();
    }, 0);
  };

  hostDocument.addEventListener("pointerup", handleRelease, true);
  hostDocument.addEventListener("pointercancel", handleRelease, true);

  return (): void => {
    hostDocument.removeEventListener("pointerup", handleRelease, true);
    hostDocument.removeEventListener("pointercancel", handleRelease, true);
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };
}
