import type { NativeScrollAxis } from "../../native-style/index.js";
import type { SwipeDirection } from "./swipe_direction.js";

/** A view that takes part in a touch: a box that handles pointers, or an area that scrolls. */
export interface NativeTouchNode {
  /** The CSS property: which drags a box handles itself. */
  readonly touchAction?: string | undefined;
  /** Whether a box follows the finger, for example after a long press. */
  readonly holdsTouch?: boolean | undefined;
  /** The direction an area scrolls in. */
  readonly scrollAxis?: NativeScrollAxis | undefined;
  /** Whether an area can still be scrolled by a finger that moves this way. */
  readonly canScroll?: ((direction: SwipeDirection) => boolean) | undefined;
  /** Keeps an area from scrolling for as long as a box follows the finger. */
  readonly hold?: ((touch: object, isHeld: boolean) => void) | undefined;
  /** Tells a box that the finger scrolls or belongs to a container around it from now on. */
  readonly cancelTouch?: ((touch: object) => void) | undefined;
}
