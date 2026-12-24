import { BaseController } from "@voloux/ui/core";

import { VectorCanvasModel } from "../models/vector_canvas_model.js";

import type { VectorCanvasState } from "../types/vector_canvas_state.js";
import type { VectorPathCommand } from "../types/vector_path_command.js";

export class VectorCanvasController extends BaseController<VectorCanvasState, VectorCanvasModel> {
  constructor(width = 0, height = 0, viewBox?: string) {
    super(new VectorCanvasModel(width, height, viewBox));
  }

  static resolveViewBox(width: number, height: number, viewBox: string | undefined): string {
    return VectorCanvasModel.resolveViewBox(width, height, viewBox);
  }

  static resolveNativeFallbackColor(
    inheritedColor: string | undefined,
    tokenForeground: string | undefined,
  ): string {
    return VectorCanvasModel.resolveNativeFallbackColor(inheritedColor, tokenForeground);
  }

  static resolveNativePaths(
    paths: readonly VectorPathCommand[],
    fallbackColor: string,
    variables?: Readonly<Record<string, string>>,
  ): readonly VectorPathCommand[] {
    return VectorCanvasModel.resolveNativePaths(paths, fallbackColor, variables);
  }

  static resolvePathStyle(cmd: VectorPathCommand): Record<string, unknown> | undefined {
    return VectorCanvasModel.resolvePathStyle(cmd);
  }
}
