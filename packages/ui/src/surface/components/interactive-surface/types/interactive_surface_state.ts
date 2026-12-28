import type { MagnetOffset } from "./magnet_offset.js";
import type { RippleState } from "./ripple_state.js";

export interface InteractiveSurfaceState {
  readonly hovered: boolean;
  readonly pressed: boolean;
  readonly focusVisible: boolean;
  /** Whether the control has the focus and is used without a pointer. */
  readonly hasKeyboardFocus: boolean;
  readonly magnetOffset: MagnetOffset;
  readonly ripples: readonly RippleState[];
}
