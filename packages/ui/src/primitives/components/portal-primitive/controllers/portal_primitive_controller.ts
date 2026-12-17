import { BaseController } from "@voloux/ui/core";

import { PortalPrimitiveModel } from "../models/portal_primitive_model.js";

import type { PortalPrimitiveState } from "../types/portal_primitive_state.js";

export class PortalPrimitiveController extends BaseController<
  PortalPrimitiveState,
  PortalPrimitiveModel
> {
  constructor(parentLayer = 0, layer?: number) {
    super(new PortalPrimitiveModel(parentLayer, layer));
  }

  static subscribeNoop(): () => void {
    return (): void => {};
  }

  static getClientSnapshot(): boolean {
    return true;
  }

  static getServerSnapshot(): boolean {
    return false;
  }

  static computeChildLayer(parentLayer: number, layer: number | undefined): number {
    return PortalPrimitiveModel.computeChildLayer(parentLayer, layer);
  }

  static resolveDirection(
    direction: "ltr" | "rtl" | "auto" | undefined,
  ): "ltr" | "rtl" | undefined {
    return PortalPrimitiveModel.resolveDirection(direction);
  }

  static resolveLayerOverlayStyle(
    parentLayer: number,
  ): { readonly position: "relative"; readonly zIndex: number } | undefined {
    return PortalPrimitiveModel.resolveLayerOverlayStyle(parentLayer);
  }
}
