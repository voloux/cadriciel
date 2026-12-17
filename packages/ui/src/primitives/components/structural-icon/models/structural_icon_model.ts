import { BaseModel } from "@voloux/ui/core";

import type { StructuralIconName } from "../types/structural_icon_name.js";
import type { StructuralIconState } from "../types/structural_icon_state.js";

export class StructuralIconModel extends BaseModel<StructuralIconState> {
  static readonly DEFAULT_SIZE = 16;
  static readonly DEFAULT_COLOR = "currentColor";
  static readonly DEFAULT_STROKE_WIDTH = 2;
  static readonly MIN_OPTICAL_STROKE = 1;
  static readonly MAX_OPTICAL_STROKE = 3;
  static readonly FALLBACK_NATIVE_COLOR = "#000000";

  constructor(
    name: StructuralIconName,
    size = StructuralIconModel.DEFAULT_SIZE,
    strokeWidth = StructuralIconModel.DEFAULT_STROKE_WIDTH,
  ) {
    super({ name, size, strokeWidth });
  }

  static resolveStrokeWidth(
    propStrokeWidth: number | undefined,
    defaultStrokeWidth: number | undefined,
    opticalWeightMatch: boolean | undefined,
    size: number,
    anchorSize: number,
  ): number {
    if (propStrokeWidth !== undefined) {
      return propStrokeWidth;
    }
    const baseStroke = defaultStrokeWidth ?? StructuralIconModel.DEFAULT_STROKE_WIDTH;
    const referenceSize = anchorSize > 0 ? anchorSize : StructuralIconModel.DEFAULT_SIZE;
    if (opticalWeightMatch === true && size > 0) {
      const scaled = Math.round(baseStroke * Math.sqrt(referenceSize / size) * 100) / 100;
      return Math.max(
        StructuralIconModel.MIN_OPTICAL_STROKE,
        Math.min(StructuralIconModel.MAX_OPTICAL_STROKE, scaled),
      );
    }
    return baseStroke;
  }

  static resolveLineJoin(lineCap: "round" | "square"): "miter" | "round" {
    return lineCap === "square" ? "miter" : "round";
  }

  static resolveNativeColor(
    propColor: string | undefined,
    inheritedColor: string | undefined,
    tokenForeground: string | undefined,
  ): string {
    if (propColor !== undefined && propColor !== "currentColor") {
      return propColor;
    }
    if (inheritedColor !== undefined && inheritedColor !== "currentColor") {
      return inheritedColor;
    }
    return tokenForeground ?? StructuralIconModel.FALLBACK_NATIVE_COLOR;
  }
}
