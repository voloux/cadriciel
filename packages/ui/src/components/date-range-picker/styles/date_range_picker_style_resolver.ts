import { FontWeightStyleResolver, SurfaceEffectsResolver } from "../../../shared/index.js";
import { CalendarStyleResolver } from "../../calendar/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export class DateRangePickerStyleResolver {
  /** A disabled picker is faded as a whole, so its months are not faded again. */
  static readonly MONTH_STYLE: PrimitiveStyle = { opacity: 1 };

  /** The title and the arrows over a month, as wide as the calendar below. */
  static resolveMonthHeaderStyle(tokens: CompiledTokenSet): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      width: CalendarStyleResolver.resolveMonthWidth(tokens),
      minWidth: 0,
    };
  }

  static resolveRootStyle(options: {
    readonly config: ResolvedVolouxConfig;
    readonly tokens: CompiledTokenSet;
    readonly schemeTokens: SchemeTokenSet;
    readonly isDisabled: boolean;
    readonly reducedMotion: boolean;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "inline-grid",
      // Two months must not hold a narrow container open, or it never gets the layout for one.
      gridTemplateColumns: "minmax(0, max-content)",
      width: "fit-content",
      maxWidth: "100%",
      fontFamily:
        options.config.typography.fontFamily[options.config.typography.roles.ui].join(", "),
      fontVariantNumeric: "tabular-nums",
      color: options.schemeTokens.foreground,
      boxSizing: "border-box",
      opacity: options.isDisabled ? options.config.interaction.disabledOpacity : 1,
      animation: options.reducedMotion
        ? undefined
        : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveContentStyle(tokens: CompiledTokenSet, isCompact: boolean): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: isCompact ? "column" : "row",
      gap: tokens.spacing["3"] ?? 12,
    };
  }

  static resolveFontWeights(config: ResolvedVolouxConfig): {
    readonly regular: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly medium: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly semibold: NonNullable<PrimitiveStyle["fontWeight"]>;
  } {
    return {
      regular: FontWeightStyleResolver.resolve(config.typography.weights.regular),
      medium: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      semibold: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
    };
  }

  static resolveFocusRingShadow(
    config: ResolvedVolouxConfig,
    schemeTokens: SchemeTokenSet,
  ): string {
    return SurfaceEffectsResolver.resolveFocusRingShadow(
      config.interaction.focusRing,
      schemeTokens,
    );
  }

  static resolveNavAnimation(
    reducedMotion: boolean,
    navDirection: "left" | "right" | null,
  ): string | undefined {
    if (reducedMotion || navDirection === null) {
      return undefined;
    }
    return navDirection === "left"
      ? "vx-slide-left var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
      : "vx-slide-right var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }
}
