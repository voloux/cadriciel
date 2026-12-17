import { BaseModel } from "@voloux/ui/core";

import type { PortalPrimitiveState } from "../types/portal_primitive_state.js";

export class PortalPrimitiveModel extends BaseModel<PortalPrimitiveState> {
  constructor(parentLayer = 0, layer?: number) {
    super({ parentLayer, childLayer: PortalPrimitiveModel.computeChildLayer(parentLayer, layer) });
  }

  static computeChildLayer(parentLayer: number, layer: number | undefined): number {
    return Math.max(parentLayer, layer ?? 0);
  }

  static resolveDirection(
    direction: "ltr" | "rtl" | "auto" | undefined,
  ): "ltr" | "rtl" | undefined {
    if (direction === "ltr" || direction === "rtl") {
      return direction;
    }
    return undefined;
  }

  static resolveLayerOverlayStyle(
    parentLayer: number,
  ): { readonly position: "relative"; readonly zIndex: number } | undefined {
    if (parentLayer > 0) {
      return { position: "relative", zIndex: parentLayer };
    }
    return undefined;
  }
}
