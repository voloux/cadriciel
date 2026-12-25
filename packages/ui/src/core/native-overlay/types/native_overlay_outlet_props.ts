import type { NativeOverlayController } from "../controllers/native_overlay_controller.js";

export interface NativeOverlayOutletProps {
  readonly controller: NativeOverlayController;
  /** Set in a window above the page, which covers the overlays of the page while it is open. */
  readonly isWindow?: boolean | undefined;
}
