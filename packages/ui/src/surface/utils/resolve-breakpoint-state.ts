import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { BreakpointName } from "../types/breakpoint-name.js";
import type { BreakpointState } from "../types/breakpoint-state.js";

type BreakpointsConfig = ResolvedVolouxConfig["layout"]["breakpoints"];

function getBreakpointThreshold(
  breakpoint: BreakpointName,
  breakpoints: BreakpointsConfig,
): number {
  switch (breakpoint) {
    case "base": {
      return 0;
    }
    case "sm": {
      return breakpoints.sm;
    }
    case "md": {
      return breakpoints.md;
    }
    case "lg": {
      return breakpoints.lg;
    }
    case "xl": {
      return breakpoints.xl;
    }
    case "xxl": {
      return breakpoints.xxl;
    }
  }
}

function resolveCurrentBreakpoint(width: number, breakpoints: BreakpointsConfig): BreakpointName {
  if (width >= breakpoints.xxl) {
    return "xxl";
  }
  if (width >= breakpoints.xl) {
    return "xl";
  }
  if (width >= breakpoints.lg) {
    return "lg";
  }
  if (width >= breakpoints.md) {
    return "md";
  }
  if (width >= breakpoints.sm) {
    return "sm";
  }
  return "base";
}

export function resolveBreakpointState(
  width: number,
  breakpoints: BreakpointsConfig,
): BreakpointState {
  const current = resolveCurrentBreakpoint(width, breakpoints);

  return {
    current,
    width,
    isAbove: (breakpoint: BreakpointName): boolean =>
      width >= getBreakpointThreshold(breakpoint, breakpoints),
    isBelow: (breakpoint: BreakpointName): boolean =>
      width < getBreakpointThreshold(breakpoint, breakpoints),
  };
}
