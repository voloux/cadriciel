import { BaseStyleResolver } from "@voloux/ui/core";
import { BackdropColorResolver } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { FontWeightStyleResolver } from "../../../shared/index.js";
import { avatarSizeMap, resolveAvatarRadius } from "../../avatar/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { AvatarGroupState } from "../types/avatar_group_state.js";
import type { AvatarGroupStyleInput } from "../types/avatar_group_style_input.js";
import type { AvatarGroupStyles } from "../types/avatar_group_styles.js";

export class AvatarGroupStyleResolver extends BaseStyleResolver<
  AvatarGroupStyleInput,
  AvatarGroupStyles
> {
  static resolveItemWrapperStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly scheme: "light" | "dark";
    readonly state: Readonly<AvatarGroupState>;
    readonly index: number;
  }): PrimitiveStyle {
    const { tokens, scheme, state, index } = options;
    const schemeTokens = tokens[scheme];
    const metrics = avatarSizeMap[state.size];
    const overlapOffset = -Math.round(metrics.dimension * 0.25);
    const badgeRadius = resolveAvatarRadius(state.resolvedShape, state.size, tokens.radii);

    let fanTransform: string | undefined;
    let itemZIndex = state.visibleCount - index;
    if (state.hoveredIndex !== null && !state.reducedMotion) {
      if (index === state.hoveredIndex) {
        fanTransform = "translateY(-4px) scale(1.08)";
        itemZIndex = state.visibleCount + 10;
      } else if (index < state.hoveredIndex) {
        fanTransform = `translateX(${String(-state.inlineSign * Math.round(metrics.dimension * 0.16))}px)`;
      } else {
        fanTransform = `translateX(${String(state.inlineSign * Math.round(metrics.dimension * 0.22))}px)`;
      }
    }

    return {
      marginInlineStart: index === 0 ? 0 : overlapOffset,
      borderRadius: badgeRadius,
      borderWidth: 2,
      borderStyle: "solid",
      borderColor: BackdropColorResolver.resolve(schemeTokens),
      boxSizing: "content-box",
      zIndex: itemZIndex,
      transform: fanTransform,
      transition: state.reducedMotion
        ? undefined
        : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
    };
  }

  static resolve(input: AvatarGroupStyleInput): AvatarGroupStyles {
    const { tokens, config, scheme, state, style } = input;
    const schemeTokens = tokens[scheme];
    const metrics = avatarSizeMap[state.size];
    const overlapOffset = -Math.round(metrics.dimension * 0.25);
    const badgeRadius = resolveAvatarRadius(state.resolvedShape, state.size, tokens.radii);
    const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

    const baseRootStyle: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
    };

    return {
      rootStyle: style !== undefined ? { ...baseRootStyle, ...style } : baseRootStyle,
      overflowButtonStyle: {
        marginInlineStart: overlapOffset,
        width: metrics.dimension,
        height: metrics.dimension,
        borderRadius: badgeRadius,
        borderWidth: 2,
        borderStyle: "solid",
        borderColor: BackdropColorResolver.resolve(schemeTokens),
        backgroundColor: TonalFillResolver.resolve(schemeTokens, "medium"),
        color: schemeTokens.foreground,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 0,
        cursor: "pointer",
        zIndex: 0,
      },
      overflowTextStyle: {
        fontFamily: uiFontFamily,
        fontSize: metrics.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        fontVariantNumeric: config.typography.tabularNumerals ? "tabular-nums" : undefined,
        color: schemeTokens.foreground,
        lineHeight: 1,
      },
      popoverStyle: {
        position: "absolute",
        top: metrics.dimension + (tokens.spacing["2"] ?? 8),
        insetInlineStart: 0,
        minWidth: 220,
        zIndex: config.layout.zIndex.popover,
        padding: tokens.spacing["3"] ?? 12,
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["2"] ?? 8,
        transformOrigin: state.inlineSign < 0 ? "top right" : "top left",
        animation: state.reducedMotion
          ? undefined
          : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      },
      popoverTitleStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        color: schemeTokens.foregroundMuted,
      },
      memberRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["2"] ?? 8,
      },
      memberInfoStyle: { display: "flex", flexDirection: "column" },
      memberNameStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.sm.fontSize,
        color: schemeTokens.foreground,
      },
      memberRoleStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
      },
    };
  }

  resolve(input: AvatarGroupStyleInput): AvatarGroupStyles {
    return AvatarGroupStyleResolver.resolve(input);
  }
}
