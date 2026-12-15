import type { BreakpointName } from "./breakpoint-name.js";

export interface BreakpointState {
  readonly current: BreakpointName;
  readonly width: number;
  readonly isAbove: (breakpoint: BreakpointName) => boolean;
  readonly isBelow: (breakpoint: BreakpointName) => boolean;
}
