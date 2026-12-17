import { BaseController } from "@voloux/ui/core";

import { StructuralIconModel } from "../models/structural_icon_model.js";

import type { StructuralIconName } from "../types/structural_icon_name.js";
import type { StructuralIconState } from "../types/structural_icon_state.js";

export class StructuralIconController extends BaseController<
  StructuralIconState,
  StructuralIconModel
> {
  static readonly DEFAULT_SIZE = StructuralIconModel.DEFAULT_SIZE;
  static readonly DEFAULT_COLOR = StructuralIconModel.DEFAULT_COLOR;

  constructor(name: StructuralIconName, size?: number, strokeWidth?: number) {
    super(new StructuralIconModel(name, size, strokeWidth));
  }

  static resolveStrokeWidth(
    propStrokeWidth: number | undefined,
    defaultStrokeWidth: number | undefined,
    opticalWeightMatch: boolean | undefined,
    size: number,
    anchorSize: number,
  ): number {
    return StructuralIconModel.resolveStrokeWidth(
      propStrokeWidth,
      defaultStrokeWidth,
      opticalWeightMatch,
      size,
      anchorSize,
    );
  }

  static resolveLineJoin(lineCap: "round" | "square"): "miter" | "round" {
    return StructuralIconModel.resolveLineJoin(lineCap);
  }

  static resolveNativeColor(
    propColor: string | undefined,
    inheritedColor: string | undefined,
    tokenForeground: string | undefined,
  ): string {
    return StructuralIconModel.resolveNativeColor(propColor, inheritedColor, tokenForeground);
  }
}
