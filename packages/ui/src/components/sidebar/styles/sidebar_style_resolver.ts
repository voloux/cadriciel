import { FillHeightStyleResolver, FontWeightStyleResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

export class SidebarStyleResolver {
  static readonly defaultSidebarWidth = 260;
  static readonly defaultCollapsedWidth = 64;

  static resolveAsideStyle(options: {
    readonly isCollapsed: boolean;
    readonly collapsedWidth: number;
    readonly currentExpandedWidth: number;
    readonly layoutTransitions: boolean;
    readonly reducedMotion: boolean;
    readonly isResizing: boolean;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      position: "relative",
      width: options.isCollapsed ? options.collapsedWidth : options.currentExpandedWidth,
      ...FillHeightStyleResolver.resolve(options.style),
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box",
      transition:
        options.layoutTransitions && !options.reducedMotion && !options.isResizing
          ? "width var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
          : undefined,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveCollapseIconName(
    isCollapsed: boolean,
    isRtl: boolean,
  ): "chevron-left" | "chevron-right" {
    if (isCollapsed) {
      return isRtl ? "chevron-left" : "chevron-right";
    }
    return isRtl ? "chevron-right" : "chevron-left";
  }

  static resolveFontWeights(config: ResolvedVolouxConfig): {
    readonly medium: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly semibold: NonNullable<PrimitiveStyle["fontWeight"]>;
  } {
    return {
      medium: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      semibold: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
    };
  }
}
