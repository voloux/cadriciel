import type { NativeOverlay } from "./native_overlay.js";

export interface NativeOverlayState {
  /** The page and the windows above it, the topmost one last. */
  readonly hosts: readonly string[];
  readonly overlays: readonly NativeOverlay[];
}
