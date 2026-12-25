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

  /** The name for a page that reads from left to right; `Icon` mirrors it with `mirrorInRtl`. */
  static resolveCollapseIconName(isCollapsed: boolean): "chevron-left" | "chevron-right" {
    return isCollapsed ? "chevron-right" : "chevron-left";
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
