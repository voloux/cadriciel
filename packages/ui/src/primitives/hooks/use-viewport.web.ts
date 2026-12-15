import { useSyncExternalStore } from "react";

import type { ViewportSize } from "../types/viewport-size.js";

const SERVER_SNAPSHOT: ViewportSize = { width: 0, height: 0 };

let cachedSnapshot: ViewportSize = SERVER_SNAPSHOT;

function getClientSnapshot(): ViewportSize {
  if (typeof window === "undefined") {
    return SERVER_SNAPSHOT;
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (cachedSnapshot.width === width && cachedSnapshot.height === height) {
    return cachedSnapshot;
  }
  cachedSnapshot = { width, height };
  return cachedSnapshot;
}

function getServerSnapshot(): ViewportSize {
  return SERVER_SNAPSHOT;
}

function subscribe(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener("resize", onStoreChange);
  return () => {
    window.removeEventListener("resize", onStoreChange);
  };
}

export function useViewport(): ViewportSize {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}
