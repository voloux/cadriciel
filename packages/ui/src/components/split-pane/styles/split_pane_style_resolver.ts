import { BaseStyleResolver } from "@voloux/ui/core";

import { SurfaceEffectsResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SplitPaneStyleInput } from "../types/split_pane_style_input.js";
import type { SplitPaneStyles } from "../types/split_pane_styles.js";

export class SplitPaneStyleResolver extends BaseStyleResolver<
  SplitPaneStyleInput,
  SplitPaneStyles
> {
  static resolve(input: SplitPaneStyleInput): SplitPaneStyles {
    const { state, tokens, config, schemeTokens, dragging, hitWidthPx, style } = input;
    const focusRingShadow = SurfaceEffectsResolver.resolveInsetFocusRingShadow(
      config.interaction.focusRing,
      schemeTokens,
    );

    const baseRoot: PrimitiveStyle = {
      display: "flex",
      flexDirection: state.isHorizontal ? "row" : "column",
      width: "100%",
      height: "100%",
      overflow: "hidden",
    };
    const rootStyle: PrimitiveStyle = style !== undefined ? { ...baseRoot, ...style } : baseRoot;

    const primaryPercent = `${String(Math.round(state.currentRatio * 10_000) / 100)}%`;
    const secondaryPercent = `${String(Math.round((1 - state.currentRatio) * 10_000) / 100)}%`;
    const handleThickness = Math.max(tokens.spacing["2"] ?? 8, hitWidthPx);
    const paneTransition =
      !dragging && !state.reducedMotion && config.motion.layoutTransitions
        ? "flex-basis var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
        : undefined;
    const isCollapsed = state.currentRatio <= 0;

    // A collapsed pane has no width but its content would stay in the tab order and the
    // accessibility tree; hide it once the collapse transition has run.
    let primaryTransition = paneTransition;
    if (paneTransition !== undefined && isCollapsed) {
      primaryTransition = `${paneTransition}, visibility 0s linear var(--vx-motion-duration-base)`;
    }

    const primaryStyle: PrimitiveStyle = {
      flexBasis: primaryPercent,
      flexGrow: 0,
      flexShrink: 0,
      minWidth: 0,
      minHeight: 0,
      overflow: "hidden",
      visibility: isCollapsed ? "hidden" : undefined,
      transition: primaryTransition,
    };

    const secondaryStyle: PrimitiveStyle = {
      flexBasis: secondaryPercent,
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      minHeight: 0,
      overflow: "hidden",
      transition: paneTransition,
    };

    const isActive = dragging || state.focused || state.hovered;
    const resizeCursor = state.isHorizontal ? "ew-resize" : "ns-resize";

    const handleStyle: PrimitiveStyle = {
      position: "relative",
      flexGrow: 0,
      flexShrink: 0,
      width: state.isHorizontal ? handleThickness : "100%",
      height: state.isHorizontal ? "100%" : handleThickness,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
      cursor: state.resizingEnabled ? resizeCursor : undefined,
      touchAction: state.resizingEnabled ? "none" : undefined,
      userSelect: "none",
      outline: "none",
      boxShadow: state.focused ? focusRingShadow : undefined,
      transition: state.reducedMotion
        ? undefined
        : "box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };

    const lineThickness = isActive ? 2 : 1;
    const hairlineStyle: PrimitiveStyle = {
      position: "absolute",
      width: state.isHorizontal ? lineThickness : "100%",
      height: state.isHorizontal ? "100%" : lineThickness,
      backgroundColor: isActive ? schemeTokens.ramps.brand.step8 : schemeTokens.borderSubtle,
      pointerEvents: "none",
      transition: state.reducedMotion
        ? undefined
        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), width var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), height var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };

    const gripThickness = dragging ? 4 : 3;
    const gripLength = dragging ? 36 : 24;
    const gripStyle: PrimitiveStyle = {
      position: "relative",
      zIndex: 1,
      width: state.isHorizontal ? gripThickness : gripLength,
      height: state.isHorizontal ? gripLength : gripThickness,
      borderRadius: tokens.radii.full,
      backgroundColor: isActive ? schemeTokens.ramps.brand.step8 : schemeTokens.ramps.neutral.step7,
      opacity: isActive ? 1 : 0.65,
      pointerEvents: "none",
      transition: state.reducedMotion
        ? undefined
        : [
            "width var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            "height var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          ].join(", "),
    };

    const hudFrameStyle: PrimitiveStyle = {
      position: "absolute",
      zIndex: config.layout.zIndex.tooltip,
      paddingInline: tokens.spacing["1.5"] ?? 6,
      paddingBlock: tokens.spacing["0.5"] ?? 2,
      pointerEvents: "none",
      whiteSpace: "nowrap",
    };

    const hudTextStyle: PrimitiveStyle = {
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      fontVariantNumeric: config.typography.tabularNumerals ? "tabular-nums" : undefined,
      color: schemeTokens.ramps.neutral.onSolid,
    };

    return {
      rootStyle,
      primaryStyle,
      secondaryStyle,
      handleStyle,
      hairlineStyle,
      gripStyle,
      hudFrameStyle,
      hudTextStyle,
    };
  }

  resolve(input: SplitPaneStyleInput): SplitPaneStyles {
    return SplitPaneStyleResolver.resolve(input);
  }
}
