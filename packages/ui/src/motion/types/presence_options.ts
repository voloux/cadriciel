import type { RefObject } from "react";

export interface PresenceOptions {
  readonly exitDurationMs?: number | undefined;
  readonly forceAnimateInNonBrowser?: boolean | undefined;
  readonly reducedMotion?: boolean | undefined;
  /** Optional element ref whose active CSS Animations (`getAnimations()`) gate unmounting. */
  readonly elementRef?: RefObject<unknown> | undefined;
}
