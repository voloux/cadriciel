import { useSyncExternalStore } from "react";

function getVisualViewport(): VisualViewport | null {
  if (typeof window === "undefined") {
    return null;
  }
  const viewport: VisualViewport | null | undefined = window.visualViewport;
  return viewport ?? null;
}

function getClientSnapshot(): number {
  const viewport = getVisualViewport();
  if (viewport === null) {
    return 0;
  }
  const diff = window.innerHeight - viewport.height - viewport.offsetTop;
  return diff > 40 ? Math.round(diff) : 0;
}

function getServerSnapshot(): number {
  return 0;
}

function subscribe(onStoreChange: () => void): () => void {
  const viewport = getVisualViewport();
  if (viewport === null) {
    return () => {};
  }
  viewport.addEventListener("resize", onStoreChange);
  viewport.addEventListener("scroll", onStoreChange);
  return () => {
    viewport.removeEventListener("resize", onStoreChange);
    viewport.removeEventListener("scroll", onStoreChange);
  };
}

export function useKeyboardHeight(): number {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}
