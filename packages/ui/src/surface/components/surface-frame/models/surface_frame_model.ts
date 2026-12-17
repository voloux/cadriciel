import { BaseModel } from "@voloux/ui/core";

import type { PendingPointerVars } from "../types/pending_pointer_vars.js";
import type { SurfaceFrameState } from "../types/surface_frame_state.js";

export class SurfaceFrameModel extends BaseModel<SurfaceFrameState> {
  static readonly MAX_TILT_DEG = 3.5;
  static readonly NATIVE_UNBLURRED_GLASS_ALPHA_FLOOR = 0.88;

  constructor(initialState: SurfaceFrameState = { pointerHovering: false }) {
    super(initialState);
  }

  static computePointerVars(
    clientX: number,
    clientY: number,
    rect: {
      readonly left: number;
      readonly top: number;
      readonly width: number;
      readonly height: number;
    },
    magnetism: number,
  ): PendingPointerVars | null {
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const px = `${(nx * 100).toFixed(1)}%`;
    const py = `${(ny * 100).toFixed(1)}%`;
    const rawDeg = (Math.atan2(ny - 0.5, nx - 0.5) * 180) / Math.PI;
    const angleDeg = Math.round((((rawDeg + 90) % 360) + 360) % 360);

    const tiltScale = Math.min(1, magnetism);
    const dx = (nx - 0.5) * 2;
    const dy = (ny - 0.5) * 2;
    const maxTilt = SurfaceFrameModel.MAX_TILT_DEG;
    const rxVal = Math.max(-maxTilt, Math.min(maxTilt, -dy * maxTilt * tiltScale));
    const ryVal = Math.max(-maxTilt, Math.min(maxTilt, dx * maxTilt * tiltScale));

    return {
      px,
      py,
      angle: `${angleDeg}deg`,
      rx: `${rxVal.toFixed(2)}deg`,
      ry: `${ryVal.toFixed(2)}deg`,
    };
  }

  setPointerHovering(pointerHovering: boolean): void {
    this.updateState((prev) =>
      prev.pointerHovering === pointerHovering ? prev : { pointerHovering },
    );
  }
}
