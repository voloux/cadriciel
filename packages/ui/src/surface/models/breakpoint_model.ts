import { BaseModel } from "@voloux/ui/core";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { BreakpointName } from "../types/breakpoint_name.js";
import type { BreakpointState } from "../types/breakpoint_state.js";

export class BreakpointModel extends BaseModel<BreakpointState> {
  static getBreakpointThreshold(
    breakpoint: BreakpointName,
    breakpoints: ResolvedVolouxConfig["layout"]["breakpoints"],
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

  static resolveCurrentBreakpoint(
    width: number,
    breakpoints: ResolvedVolouxConfig["layout"]["breakpoints"],
  ): BreakpointName {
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

  static createState(
    width: number,
    breakpoints: ResolvedVolouxConfig["layout"]["breakpoints"],
  ): BreakpointState {
    const current = BreakpointModel.resolveCurrentBreakpoint(width, breakpoints);
    return {
      current,
      width,
      isAbove: (breakpoint: BreakpointName): boolean =>
        width >= BreakpointModel.getBreakpointThreshold(breakpoint, breakpoints),
      isBelow: (breakpoint: BreakpointName): boolean =>
        width < BreakpointModel.getBreakpointThreshold(breakpoint, breakpoints),
    };
  }

  setBreakpointState(next: BreakpointState): void {
    this.setState(next);
  }
}
