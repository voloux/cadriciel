import { useEffect, useMemo, useState } from "react";
import { Dimensions } from "react-native";

import { resolveBreakpointState } from "../utils/resolve-breakpoint-state.js";
import { useVolouxConfig } from "./use-voloux-config.js";

import type { BreakpointState } from "../types/breakpoint-state.js";

export function useBreakpoint(): BreakpointState {
  const config = useVolouxConfig();
  const [width, setWidth] = useState<number>(() => Dimensions.get("window").width);

  useEffect(() => {
    const subscription = Dimensions.addEventListener("change", (dims) => {
      setWidth(dims.window.width);
    });
    return () => {
      subscription.remove();
    };
  }, []);

  const { breakpoints } = config.layout;

  return useMemo(() => resolveBreakpointState(width, breakpoints), [width, breakpoints]);
}
