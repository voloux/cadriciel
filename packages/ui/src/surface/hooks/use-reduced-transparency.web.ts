import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-transparency: reduce)";

function subscribe(callback: () => void): () => void {
  if (typeof globalThis.matchMedia !== "function") {
    return () => {
      // No-op when matchMedia is unavailable
    };
  }
  const media = globalThis.matchMedia(QUERY);
  media.addEventListener("change", callback);
  return () => {
    media.removeEventListener("change", callback);
  };
}

function getSnapshot(): boolean {
  if (typeof globalThis.matchMedia !== "function") {
    return false;
  }
  return globalThis.matchMedia(QUERY).matches;
}

function getServerSnapshot(): boolean {
  return false;
}

export function useReducedTransparency(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
