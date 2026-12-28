import { BaseModel } from "@voloux/ui/core";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { StructuralIconModel } from "../../structural-icon/models/structural_icon_model.js";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { VectorPathCommand } from "../../vector-canvas/types/vector_path_command.js";
import type { BootstrapIconName } from "../types/bootstrap_icon_name.js";
import type { BootstrapIconPathEntry } from "../types/bootstrap_icon_path_entry.js";
import type { IconDefaults } from "../types/icon_defaults.js";
import type { IconSize } from "../types/icon_size.js";
import type { IconState } from "../types/icon_state.js";

export class IconModel extends BaseModel<IconState> {
  static readonly DEFAULT_SIZE = 16;
  static readonly DEFAULT_COLOR = "currentColor";
  static readonly FALLBACK_NATIVE_COLOR = "#000000";
  static readonly #DIRECTIONAL_ICON_REGEX =
    /(?:^|-)(?:left|right|reply|forward|backspace|indent|unindent|redo|undo|arrow-return|box-arrow|send|sidebar|list-(?:ul|task|nested))(?:$|-)/;
  /** Media controls follow the direction of the tape, and clocks turn the same way everywhere. */
  static readonly #NON_DIRECTIONAL_EXCLUSION_REGEX =
    /(?:^|-)(?:play|pause|skip|fast|clock|watch|stopwatch|check)(?:$|-)/;
  /** Named sizes in pixels, next to body text of 16px. */
  static readonly ICON_SIZE_SCALE: Readonly<Record<"xs" | "sm" | "md" | "lg" | "xl", number>> = {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 20,
    xl: 24,
  };

  constructor(
    name: BootstrapIconName,
    size = IconModel.DEFAULT_SIZE,
    color = IconModel.DEFAULT_COLOR,
  ) {
    super({ name, size, color });
  }

  static isDirectionalIcon(name: string): boolean {
    if (IconModel.#NON_DIRECTIONAL_EXCLUSION_REGEX.test(name)) {
      return false;
    }
    return IconModel.#DIRECTIONAL_ICON_REGEX.test(name);
  }

  /** The line that icon sets drawn with strokes get, as configured for the structural icons. */
  static resolveStroke(params: {
    readonly defaults: IconDefaults | null;
    readonly icons:
      | Pick<IconDefaults, "strokeWidth" | "lineCap" | "opticalWeightMatch">
      | undefined;
    readonly size: number;
    readonly anchorSize: number;
  }): { readonly strokeWidth: number; readonly lineCap: "round" | "square" } {
    const { defaults, icons, size, anchorSize } = params;
    return {
      strokeWidth: StructuralIconModel.resolveStrokeWidth(
        undefined,
        defaults?.strokeWidth ?? icons?.strokeWidth,
        defaults?.opticalWeightMatch ?? icons?.opticalWeightMatch,
        size,
        anchorSize,
      ),
      lineCap: defaults?.lineCap ?? icons?.lineCap ?? "round",
    };
  }

  /** Named sizes follow the size of the text in the theme, numbers are exact pixels. */
  static resolveSize(
    size: IconSize | undefined,
    fallbackSize: number,
    tokens?: Pick<CompiledTokenSet, "typography">,
  ): number {
    if (size === undefined) {
      return fallbackSize;
    }
    if (typeof size === "number") {
      return size;
    }
    const referenceSize = IconModel.ICON_SIZE_SCALE[size];
    return tokens === undefined ? referenceSize : TextScaleResolver.resolve(tokens, referenceSize);
  }

  static resolveWebColor(
    propColor: string | undefined,
    toneColor: string | undefined,
    defaultsColor: string | undefined,
  ): string {
    if (propColor !== undefined) {
      return propColor;
    }
    if (toneColor !== undefined) {
      return toneColor;
    }
    if (defaultsColor !== undefined) {
      return defaultsColor;
    }
    return IconModel.DEFAULT_COLOR;
  }

  static resolveNativeColor(
    propColor: string | undefined,
    toneColor: string | undefined,
    defaultsColor: string | undefined,
    inheritedColor: string | undefined,
    tokenForeground: string | undefined,
  ): string {
    if (propColor !== undefined && propColor !== "currentColor") {
      return propColor;
    }
    if (toneColor !== undefined) {
      return toneColor;
    }
    if (defaultsColor !== undefined && defaultsColor !== "currentColor") {
      return defaultsColor;
    }
    if (inheritedColor !== undefined && inheritedColor !== "currentColor") {
      return inheritedColor;
    }
    return tokenForeground ?? IconModel.FALLBACK_NATIVE_COLOR;
  }

  static buildTransformString(
    rotate: number | undefined,
    flip: "horizontal" | "vertical" | "both" | undefined,
    mirrorInRtl: boolean | undefined,
    isRtl: boolean,
    existingTransform: string | undefined,
  ): string | undefined {
    const parts: string[] = [];
    if (existingTransform !== undefined && existingTransform.length > 0) {
      parts.push(existingTransform);
    }
    if (rotate !== undefined && rotate !== 0) {
      parts.push(`rotate(${String(rotate)}deg)`);
    }
    const baseFlipX = flip === "horizontal" || flip === "both";
    const flipX = mirrorInRtl === true && isRtl ? !baseFlipX : baseFlipX;
    const flipY = flip === "vertical" || flip === "both";

    if (flipX && flipY) {
      parts.push("scale(-1, -1)");
    } else if (flipX) {
      parts.push("scaleX(-1)");
    } else if (flipY) {
      parts.push("scaleY(-1)");
    }

    return parts.length > 0 ? parts.join(" ") : undefined;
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
    const transform = IconModel.buildTransformString(
      params.rotate,
      params.flip,
      params.mirrorInRtl,
      params.isRtl,
      params.style?.transform,
    );
    const shouldSpin = params.spin === true && !params.isMotionReduced;
    const animation = shouldSpin
      ? (params.style?.animation ?? "vx-spin 1s linear infinite")
      : params.style?.animation;

    if (params.style === undefined && transform === undefined && animation === undefined) {
      return undefined;
    }

    const base: Record<string, unknown> = params.style !== undefined ? { ...params.style } : {};
    if (transform !== undefined) {
      base.transform = transform;
    }
    if (animation !== undefined) {
      base.animation = animation;
    }
    return base;
  }

  static toVectorPaths(
    entries: readonly BootstrapIconPathEntry[],
    color: string,
  ): readonly VectorPathCommand[] {
    return entries.map((entry): VectorPathCommand => {
      if (typeof entry === "string") {
        return { d: entry, fill: color };
      }
      return { d: entry[0], fill: color, fillRule: entry[1], opacity: entry[2] };
    });
  }
}
