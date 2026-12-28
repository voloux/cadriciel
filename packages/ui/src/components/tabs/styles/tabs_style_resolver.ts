import {
  ColorSpaceController,
  TonalFillResolver,
  TokenCompilerController,
} from "@voloux/ui/tokens";

import { ButtonRadiusResolver, FontWeightStyleResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet, SemanticTone } from "@voloux/ui/tokens";

import type { TabsPanelDirection } from "../types/tabs_panel_direction.js";
import type { TabsVariant } from "../types/tabs_variant.js";

export class TabsStyleResolver {
  static resolveContainerStyle(options: {
    readonly isVertical: boolean;
    readonly fullWidth: boolean;
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: options.isVertical ? "row" : "column",
      // Without room beside vertical tabs, their panel moves below them.
      flexWrap: options.isVertical ? "wrap" : undefined,
      gap: options.tokens.spacing["3"] ?? 12,
      width: options.fullWidth ? "100%" : undefined,
      boxSizing: "border-box",
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveSegmentedGeometry(options: {
    readonly config: ResolvedVolouxConfig;
    readonly tokens: CompiledTokenSet;
  }): {
    readonly padding: number;
    readonly trackRadius: number;
    readonly radius: number;
    readonly tabMinHeight: number;
  } {
    const padding = options.tokens.spacing["1"] ?? 4;
    const trackRadius = ButtonRadiusResolver.resolve(options.tokens, "lg");
    const radius = TokenCompilerController.computeConcentricRadius(
      trackRadius,
      padding,
      options.config.geometry.concentricRadius,
      options.config.geometry.concentricRadiusFloor,
    );
    const tabMinHeight = Math.max(28, options.tokens.controlHeights.md - padding * 2);
    return { padding, trackRadius, radius, tabMinHeight };
  }

  /** The track hugs its tabs, and scrolls them once they are wider than the container. */
  static resolveTrackStyle(fullWidth: boolean): PrimitiveStyle {
    return { width: fullWidth ? "100%" : "fit-content", maxWidth: "100%", boxSizing: "border-box" };
  }

  static resolveTabVisuals(options: {
    readonly variant: TabsVariant;
    readonly tone: SemanticTone;
    readonly isSelected: boolean;
    readonly isHovered: boolean;
    readonly isDisabled: boolean;
    readonly isVertical: boolean;
    readonly isDraggingThis: boolean;
    readonly isDropTarget: boolean;
    readonly indicatorReady: boolean;
    readonly segmentedRadius: number;
    readonly config: ResolvedVolouxConfig;
    readonly tokens: CompiledTokenSet;
    readonly schemeTokens: SchemeTokenSet;
  }): {
    readonly backgroundColor: string;
    readonly textColor: string;
    readonly borderBottomColor: string;
    readonly borderInlineEndColor: string;
    readonly cornerStyle: PrimitiveStyle;
    readonly badgeBg: string;
    readonly badgeColor: string;
    readonly opacity: number;
    readonly dropPreviewStyle: PrimitiveStyle;
    readonly labelFontWeight: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly badgeFontWeight: NonNullable<PrimitiveStyle["fontWeight"]>;
  } {
    const {
      variant,
      tone,
      isSelected,
      isHovered,
      isDisabled,
      isVertical,
      isDraggingThis,
      isDropTarget,
      indicatorReady,
      segmentedRadius,
      config,
      tokens,
      schemeTokens,
    } = options;

    let backgroundColor = "transparent";
    let textColor = schemeTokens.foregroundMuted;
    let borderBottomColor = "transparent";
    let borderInlineEndColor = "transparent";
    let cornerStyle: PrimitiveStyle;

    if (variant === "underline") {
      // Only the corners away from the line are round, so the line stays straight.
      const radius = Math.min(tokens.radii.sm, tokens.controlHeights.sm / 2);
      cornerStyle = {
        borderStartStartRadius: radius,
        ...(isVertical ? { borderEndStartRadius: radius } : { borderStartEndRadius: radius }),
      };
      if (isSelected) {
        textColor = schemeTokens.ramps[tone].step11;
        if (!indicatorReady) {
          if (isVertical) {
            borderInlineEndColor = schemeTokens.ramps[tone].step9;
          } else {
            borderBottomColor = schemeTokens.ramps[tone].step9;
          }
        }
      } else if (isHovered) {
        textColor = schemeTokens.foreground;
        backgroundColor = TonalFillResolver.resolve(schemeTokens);
      }
    } else if (variant === "segmented") {
      cornerStyle = { borderRadius: segmentedRadius };
      if (isSelected) {
        if (!indicatorReady) {
          backgroundColor = schemeTokens.ramps[tone].step9;
        }
        textColor = schemeTokens.ramps[tone].onSolid;
      } else if (isHovered) {
        textColor = schemeTokens.foreground;
        backgroundColor = TonalFillResolver.resolve(schemeTokens);
      }
    } else {
      cornerStyle = { borderRadius: tokens.radii.full };
      if (isSelected) {
        if (!indicatorReady) {
          backgroundColor = TonalFillResolver.resolve(schemeTokens, "subtle", tone);
        }
        textColor = schemeTokens.ramps[tone].step11;
      } else if (isHovered) {
        textColor = schemeTokens.foreground;
        backgroundColor = TonalFillResolver.resolve(schemeTokens);
      }
    }

    let badgeBg = TonalFillResolver.resolve(schemeTokens, isHovered ? "medium" : "subtle");
    let badgeColor = textColor;
    if (isSelected) {
      if (variant === "segmented") {
        badgeColor = schemeTokens.ramps[tone].onSolid;
        badgeBg = ColorSpaceController.formatWithAlpha(
          ColorSpaceController.parseToOklch(badgeColor),
          0.2,
        );
      } else {
        badgeBg = TonalFillResolver.resolve(schemeTokens, "medium", tone);
        badgeColor = schemeTokens.ramps[tone].step11;
      }
    }

    const dragConfig = config.interaction.dragAndDrop;
    let dropPreviewStyle: PrimitiveStyle = {};
    if (isDropTarget) {
      if (dragConfig.dropPreviewStyle === "line") {
        dropPreviewStyle = isVertical
          ? {
              borderTopWidth: 2,
              borderTopStyle: "solid",
              borderTopColor: schemeTokens.ramps[tone].step9,
            }
          : {
              borderInlineStartWidth: 2,
              borderInlineStartStyle: "solid",
              borderInlineStartColor: schemeTokens.ramps[tone].step9,
            };
      } else if (dragConfig.dropPreviewStyle === "slot") {
        dropPreviewStyle = {
          outline: `1px dashed ${schemeTokens.ramps[tone].step9}`,
          borderRadius: tokens.radii.md,
        };
      } else {
        dropPreviewStyle = {
          backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", tone),
          borderRadius: tokens.radii.md,
        };
      }
    }

    let opacity = 1;
    if (isDisabled) {
      opacity = config.interaction.disabledOpacity;
    } else if (isDraggingThis && dragConfig.dropPreviewStyle === "ghost") {
      opacity = 0.45;
    }

    const labelFontWeight = FontWeightStyleResolver.resolve(
      isSelected ? config.typography.weights.semibold : config.typography.weights.medium,
    );
    const badgeFontWeight = FontWeightStyleResolver.resolve(config.typography.weights.semibold);

    return {
      backgroundColor,
      textColor,
      borderBottomColor,
      borderInlineEndColor,
      cornerStyle,
      badgeBg,
      badgeColor,
      opacity,
      dropPreviewStyle,
      labelFontWeight,
      badgeFontWeight,
    };
  }

  static resolvePanelAnimation(
    isMotionReduced: boolean,
    panelDirection: TabsPanelDirection,
  ): string | undefined {
    if (isMotionReduced) {
      return undefined;
    }
    if (panelDirection === "left") {
      return "vx-slide-left var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    }
    if (panelDirection === "right") {
      return "vx-slide-right var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    }
    return "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
  }
}
