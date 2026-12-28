import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  FittedWidthStyleResolver,
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { CalendarGrid } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet, SemanticTone } from "@voloux/ui/tokens";

import type { CalendarNavDirection } from "../types/calendar_nav_direction.js";

export class CalendarStyleResolver {
  static readonly #MONTH_WIDTH = 280;

  /** The width of one month: seven days, or the title between its arrows. */
  static resolveMonthWidth(tokens: CompiledTokenSet): number {
    return TextScaleResolver.resolveRoom(tokens, CalendarStyleResolver.#MONTH_WIDTH);
  }

  /** Width with the frame's padding, which takes no room from the days in brands with more of it. */
  static resolveFramedWidth(tokens: CompiledTokenSet): number {
    return CalendarStyleResolver.resolveMonthWidth(tokens) - 24 + 2 * (tokens.spacing["3"] ?? 12);
  }

  /** The room for the parts of the calendar inside its frame. */
  static resolveContentWidth(tokens: CompiledTokenSet, isEmbedded: boolean): number {
    return isEmbedded
      ? CalendarStyleResolver.resolveMonthWidth(tokens)
      : CalendarStyleResolver.resolveFramedWidth(tokens) -
          2 * ((tokens.spacing["3"] ?? 12) + BorderStyleResolver.resolveWidth(tokens));
  }

  static resolveRootStyle(options: {
    readonly config: ResolvedVolouxConfig;
    readonly tokens: CompiledTokenSet;
    readonly schemeTokens: SchemeTokenSet;
    readonly isEmbedded: boolean;
    readonly isDisabled: boolean;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: options.tokens.spacing["2"] ?? 8,
      ...FittedWidthStyleResolver.resolve(
        options.isEmbedded
          ? CalendarStyleResolver.resolveMonthWidth(options.tokens)
          : CalendarStyleResolver.resolveFramedWidth(options.tokens),
      ),
      fontFamily:
        options.config.typography.fontFamily[options.config.typography.roles.ui].join(", "),
      color: options.schemeTokens.foreground,
      opacity: options.isDisabled ? options.config.interaction.disabledOpacity : undefined,
      boxSizing: "border-box",
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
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

  static resolveMonthGridAnimation(
    reducedMotion: boolean,
    navDirection: CalendarNavDirection,
  ): string | undefined {
    if (reducedMotion) {
      return undefined;
    }
    if (navDirection === "left") {
      return "vx-slide-left var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
    }
    if (navDirection === "right") {
      return "vx-slide-right var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
    }
    return "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  static resolveDayCellVisuals(options: {
    readonly cell: CalendarGrid["cells"][number];
    readonly isSelected: boolean;
    readonly isToday: boolean;
    readonly isDisabled: boolean;
    readonly isHovered: boolean;
    readonly tone: SemanticTone;
    readonly tokens: CompiledTokenSet;
    readonly schemeTokens: SchemeTokenSet;
  }): {
    readonly bgColor: string;
    readonly textColor: string;
    readonly cellOpacity: number;
    readonly cellRadiusStyle: PrimitiveStyle;
    readonly showTodayRing: boolean;
  } {
    const { cell, isSelected, isToday, isDisabled, isHovered, tone, tokens, schemeTokens } =
      options;
    const isRangeEndpoint = cell.isRangeStart || cell.isRangeEnd;
    const isRangeMiddle = cell.isInRange && !isRangeEndpoint;

    let bgColor = "transparent";
    let textColor = cell.isCurrentMonth ? schemeTokens.foreground : schemeTokens.foregroundMuted;

    if (isSelected || isRangeEndpoint) {
      bgColor = schemeTokens.ramps[tone].step9;
      textColor = schemeTokens.ramps[tone].onSolid;
    } else if (cell.isInRange) {
      bgColor = TonalFillResolver.resolve(schemeTokens, "subtle", tone);
      textColor = schemeTokens.ramps[tone].step11;
    } else if (isHovered) {
      bgColor = TonalFillResolver.resolve(schemeTokens);
    }

    const cellOpacity = isDisabled ? tokens.config.interaction.disabledOpacity : 1;

    let cellRadiusStyle: PrimitiveStyle = { borderRadius: tokens.radii.sm };
    if (isRangeMiddle) {
      cellRadiusStyle = { borderRadius: 0 };
    } else if (cell.isRangeStart && !cell.isRangeEnd && cell.isInRange) {
      cellRadiusStyle = {
        borderStartStartRadius: tokens.radii.sm,
        borderEndStartRadius: tokens.radii.sm,
        borderStartEndRadius: 0,
        borderEndEndRadius: 0,
      };
    } else if (cell.isRangeEnd && !cell.isRangeStart && cell.isInRange) {
      cellRadiusStyle = {
        borderStartStartRadius: 0,
        borderEndStartRadius: 0,
        borderStartEndRadius: tokens.radii.sm,
        borderEndEndRadius: tokens.radii.sm,
      };
    }

    return {
      bgColor,
      textColor,
      cellOpacity,
      cellRadiusStyle,
      showTodayRing: isToday && !isSelected && !isRangeEndpoint,
    };
  }
}
