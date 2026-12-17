import { BaseModel } from "@voloux/ui/core";

import type { VectorCanvasState } from "../types/vector_canvas_state.js";
import type { VectorPathCommand } from "../types/vector_path_command.js";

export class VectorCanvasModel extends BaseModel<VectorCanvasState> {
  static readonly FALLBACK_COLOR = "#000000";

  constructor(width = 0, height = 0, viewBox?: string) {
    super({ width, height, viewBox: VectorCanvasModel.resolveViewBox(width, height, viewBox) });
  }

  static resolveViewBox(width: number, height: number, viewBox: string | undefined): string {
    return viewBox ?? `0 0 ${String(width)} ${String(height)}`;
  }

  static resolvePaintColor(value: string | undefined, fallbackColor: string): string | undefined {
    if (value === "currentColor") {
      return fallbackColor;
    }
    return value;
  }

  static resolveNativeFallbackColor(
    inheritedColor: string | undefined,
    tokenForeground: string | undefined,
  ): string {
    if (inheritedColor !== undefined && inheritedColor !== "currentColor") {
      return inheritedColor;
    }
    return tokenForeground ?? VectorCanvasModel.FALLBACK_COLOR;
  }

  static resolveNativePaths(
    paths: readonly VectorPathCommand[],
    fallbackColor: string,
  ): readonly VectorPathCommand[] {
    return paths.map((path) => ({
      ...path,
      fill: VectorCanvasModel.resolvePaintColor(path.fill, fallbackColor),
      stroke: VectorCanvasModel.resolvePaintColor(path.stroke, fallbackColor),
    }));
  }

  static resolvePathStyle(cmd: VectorPathCommand): Record<string, unknown> | undefined {
    if (
      cmd.transition === undefined &&
      cmd.animation === undefined &&
      cmd.transformOrigin === undefined
    ) {
      return undefined;
    }
    const pathStyle: Record<string, unknown> = {};
    if (cmd.transition !== undefined) {
      pathStyle.transition = cmd.transition;
    }
    if (cmd.animation !== undefined) {
      pathStyle.animation = cmd.animation;
    }
    if (cmd.transformOrigin !== undefined) {
      pathStyle.transformOrigin = cmd.transformOrigin;
      pathStyle.transformBox = "fill-box";
    }
    return pathStyle;
  }
}
