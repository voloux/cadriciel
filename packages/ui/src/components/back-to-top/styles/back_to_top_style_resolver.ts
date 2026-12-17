import { buildProgressRingPath } from "../utils/build_progress_ring_path.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle, VectorPathCommand } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export class BackToTopStyleResolver {
  static readonly buttonSizePx = 48;
  static readonly ringCenter = 24;
  static readonly ringRadius = 21;
  static readonly ringStrokeWidth = 2.5;
  static readonly ringCircumference = 2 * Math.PI * 21;

  static resolveRingPaths(options: {
    readonly progress?: number | undefined;
    readonly schemeTokens: SchemeTokenSet;
    readonly isMotionReduced: boolean;
  }): readonly VectorPathCommand[] {
    if (options.progress === undefined) {
      return [];
    }
    const clampedProgress = Math.max(0, Math.min(1, options.progress));
    const circlePath = buildProgressRingPath(
      BackToTopStyleResolver.ringCenter,
      BackToTopStyleResolver.ringCenter,
      BackToTopStyleResolver.ringRadius,
      1,
    );
    const dashOffset = BackToTopStyleResolver.ringCircumference * (1 - clampedProgress);
    return [
      {
        d: circlePath,
        stroke: options.schemeTokens.borderSubtle,
        strokeWidth: BackToTopStyleResolver.ringStrokeWidth,
        strokeLinecap: "round",
      },
      {
        d: circlePath,
        stroke: options.schemeTokens.ramps.brand.step9,
        strokeWidth: BackToTopStyleResolver.ringStrokeWidth,
        strokeLinecap: "round",
        strokeDasharray: BackToTopStyleResolver.ringCircumference,
        strokeDashoffset: dashOffset,
        transition: !options.isMotionReduced
          ? "stroke-dashoffset var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
          : undefined,
      },
    ];
  }

  static resolveContainerStyle(options: {
    readonly config: ResolvedVolouxConfig;
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const offset = options.tokens.spacing["5"] ?? 20;
    const base: PrimitiveStyle = {
      position: "fixed",
      bottom: offset,
      insetInlineEnd: offset,
      zIndex: options.config.layout.zIndex.overlay,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveSurfaceState(options: {
    readonly isDisabled: boolean;
    readonly pressed: boolean;
    readonly hovered: boolean;
  }): "disabled" | "hover" | "press" | "rest" {
    if (options.isDisabled) {
      return "disabled";
    }
    if (options.pressed) {
      return "press";
    }
    if (options.hovered) {
      return "hover";
    }
    return "rest";
  }
}
