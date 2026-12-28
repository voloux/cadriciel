import { BaseController } from "@voloux/ui/core";

import { SafeAreaPrimitiveModel } from "../models/safe_area_primitive_model.js";

import type { ElectronWindowInsets } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { SafeAreaEdge } from "../types/safe_area_edge.js";
import type { SafeAreaPrimitiveState } from "../types/safe_area_primitive_state.js";

export class SafeAreaPrimitiveController extends BaseController<
  SafeAreaPrimitiveState,
  SafeAreaPrimitiveModel
> {
  constructor(edges?: readonly SafeAreaEdge[]) {
    super(new SafeAreaPrimitiveModel(edges));
  }

  static resolveWebStyle(
    edges: readonly SafeAreaEdge[] | undefined,
    style: PrimitiveStyle | undefined,
    direction?: "ltr" | "rtl",
  ): PrimitiveStyle {
    return SafeAreaPrimitiveModel.resolveWebStyle(edges, style, direction);
  }

  static resolveElectronStyle(
    edges: readonly SafeAreaEdge[] | undefined,
    titleBarInsets: ElectronWindowInsets,
    style: PrimitiveStyle | undefined,
    direction?: "ltr" | "rtl",
  ): PrimitiveStyle {
    return SafeAreaPrimitiveModel.resolveElectronStyle(edges, titleBarInsets, style, direction);
  }

  static shouldUseNativeSafeAreaView(edges: readonly SafeAreaEdge[] | undefined): boolean {
    return SafeAreaPrimitiveModel.shouldUseNativeSafeAreaView(edges);
  }

  static includesTopEdge(edges: readonly SafeAreaEdge[] | undefined): boolean {
    return SafeAreaPrimitiveModel.includesTopEdge(edges);
  }
}
