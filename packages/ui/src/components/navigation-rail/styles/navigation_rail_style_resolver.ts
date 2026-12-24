import { FillHeightStyleResolver, FontWeightStyleResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

export class NavigationRailStyleResolver {
  static resolveContainerStyle(options: {
    readonly isExpanded: boolean;
    readonly isMotionReduced: boolean;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      width: options.isExpanded ? 220 : 76,
      ...FillHeightStyleResolver.resolve(options.style),
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box",
      transition: !options.isMotionReduced
        ? "width var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
        : undefined,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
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
