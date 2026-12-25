import { BaseController } from "../../mvc/controllers/base_controller.js";
import { NativeOverlayModel } from "../models/native_overlay_model.js";

import type { ReactNode } from "react";

import type { NativeOverlayState } from "../types/native_overlay_state.js";

/** Knows what floats above an app, and which of its windows is the topmost one. */
export class NativeOverlayController extends BaseController<
  NativeOverlayState,
  NativeOverlayModel
> {
  constructor(model: NativeOverlayModel = new NativeOverlayModel()) {
    super(model);
  }

  /** Registers the page, or a window above it. Returns a function that removes it again. */
  addHost(id: string, isWindow: boolean): () => void {
    this.model.addHost(id, isWindow);
    return (): void => {
      this.model.removeHost(id);
    };
  }

  /** Shows an overlay above the others, or replaces the content of one that is shown already. */
  show(id: string, render: () => ReactNode): void {
    this.model.setOverlay({ id, render });
  }

  hide(id: string): void {
    this.model.removeOverlay(id);
  }
}
