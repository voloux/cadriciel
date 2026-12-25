import { BaseController } from "@voloux/ui/core";

import { IconModel } from "../models/icon_model.js";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { VectorPathCommand } from "../../vector-canvas/types/vector_path_command.js";
import type { BootstrapIconName } from "../types/bootstrap_icon_name.js";
import type { BootstrapIconPathEntry } from "../types/bootstrap_icon_path_entry.js";
import type { IconSize } from "../types/icon_size.js";
import type { IconState } from "../types/icon_state.js";

export class IconController extends BaseController<IconState, IconModel> {
  static readonly DEFAULT_SIZE = IconModel.DEFAULT_SIZE;

  constructor(name: BootstrapIconName, size?: number, color?: string) {
    super(new IconModel(name, size, color));
  }

  static isDirectionalIcon(name: string): boolean {
    return IconModel.isDirectionalIcon(name);
  }

  static resolveStroke(
    params: Parameters<typeof IconModel.resolveStroke>[0],
  ): ReturnType<typeof IconModel.resolveStroke> {
    return IconModel.resolveStroke(params);
  }

  static resolveSize(
    size: IconSize | undefined,
    fallbackSize: number,
    tokens?: Pick<CompiledTokenSet, "typography">,
  ): number {
    return IconModel.resolveSize(size, fallbackSize, tokens);
  }

  static resolveWebColor(
    propColor: string | undefined,
    toneColor: string | undefined,
    defaultsColor: string | undefined,
  ): string {
    return IconModel.resolveWebColor(propColor, toneColor, defaultsColor);
  }

  static resolveNativeColor(
    propColor: string | undefined,
    toneColor: string | undefined,
    defaultsColor: string | undefined,
    inheritedColor: string | undefined,
    tokenForeground: string | undefined,
  ): string {
    return IconModel.resolveNativeColor(
      propColor,
      toneColor,
      defaultsColor,
      inheritedColor,
      tokenForeground,
    );
  }

  static buildTransformString(
    rotate: number | undefined,
    flip: "horizontal" | "vertical" | "both" | undefined,
    mirrorInRtl: boolean | undefined,
    isRtl: boolean,
    existingTransform: string | undefined,
  ): string | undefined {
    return IconModel.buildTransformString(rotate, flip, mirrorInRtl, isRtl, existingTransform);
  }

  static resolveWebStyle(params: {
    readonly style: PrimitiveStyle | undefined;
    readonly rotate: number | undefined;
    readonly flip: "horizontal" | "vertical" | "both" | undefined;
    readonly mirrorInRtl: boolean | undefined;
    readonly isRtl: boolean;
    readonly spin: boolean | undefined;
    readonly isMotionReduced: boolean;
  }): PrimitiveStyle | undefined {
    return IconModel.resolveWebStyle(params);
  }

  static toVectorPaths(
    entries: readonly BootstrapIconPathEntry[],
    color: string,
  ): readonly VectorPathCommand[] {
    return IconModel.toVectorPaths(entries, color);
  }

  static prefersSystemReducedMotion(): boolean {
    const matchMediaFn: unknown = Reflect.get(globalThis, "matchMedia");
    if (typeof matchMediaFn !== "function") {
      return false;
    }
    const queryResult: unknown = Reflect.apply(matchMediaFn, globalThis, [
      "(prefers-reduced-motion: reduce)",
    ]);
    return (
      typeof queryResult === "object" &&
      queryResult !== null &&
      "matches" in queryResult &&
      Reflect.get(queryResult, "matches") === true
    );
  }
}
