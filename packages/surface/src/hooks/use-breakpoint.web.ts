import { useMemo, useSyncExternalStore } from "react";

import { resolveBreakpointState } from "../utils/resolve-breakpoint-state.js";
import { useVolouxConfig } from "./use-voloux-config.js";

import type { BreakpointState } from "../types/breakpoint-state.js";

function subscribe(callback: () => void): () => void {
  if (!("window" in globalThis) || typeof globalThis.window.addEventListener !== "function") {
    return () => {
      // No-op when window is unavailable
    };
  }
  globalThis.window.addEventListener("resize", callback);
  return () => {
    globalThis.window.removeEventListener("resize", callback);
  };
}

function getSnapshot(): number {
  if (!("window" in globalThis) || typeof globalThis.window.innerWidth !== "number") {
    return 0;
  }
  return globalThis.window.innerWidth;
}

function getServerSnapshot(): number {
  return 0;
}

export function useBreakpoint(): BreakpointState {
  const config = useVolouxConfig();
  const width = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const { breakpoints } = config.layout;

  return useMemo(() => resolveBreakpointState(width, breakpoints), [width, breakpoints]);
}
