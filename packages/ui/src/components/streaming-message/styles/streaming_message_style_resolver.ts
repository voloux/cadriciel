import { BaseStyleResolver } from "@voloux/ui/core";
import { CornerRadiusResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { StreamingMessageStyleInput } from "../types/streaming_message_style_input.js";
import type { StreamingMessageStyles } from "../types/streaming_message_styles.js";
import type { StreamingToolCall } from "../types/streaming_tool_call.js";

export class StreamingMessageStyleResolver extends BaseStyleResolver<
  StreamingMessageStyleInput,
  StreamingMessageStyles
> {
  static resolveToolStyles(options: {
    readonly tokens: CompiledTokenSet;
    readonly config: ResolvedVolouxConfig;
    readonly scheme: "light" | "dark";
    readonly status: StreamingToolCall["status"];
    readonly reducedMotion: boolean;
  }): {
    readonly statusColor: string;
    readonly pillStyle: PrimitiveStyle;
    readonly iconWrapStyle: PrimitiveStyle;
    readonly nameStyle: PrimitiveStyle;
    readonly statusTextStyle: PrimitiveStyle;
  } {
    const { tokens, config, scheme, status, reducedMotion } = options;
    const schemeTokens = tokens[scheme];
    const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const monoFont = config.typography.fontFamily.mono.join(", ");

    let statusColor = schemeTokens.ramps.brand.step11;
    let statusBg = TonalFillResolver.resolve(schemeTokens, "subtle", "brand");
    if (status === "complete") {
      statusColor = schemeTokens.ramps.success.step11;
      statusBg = schemeTokens.ramps.success.step3;
    } else if (status === "error") {
      statusColor = schemeTokens.ramps.danger.step11;
      statusBg = schemeTokens.ramps.danger.step3;
    }

    let animation: string | undefined;
    if (!reducedMotion) {
      animation =
        status === "running"
          ? "vx-spin 1s linear infinite"
          : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
    }

    return {
      statusColor,
      pillStyle: {
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["2"] ?? 8,
        maxWidth: "100%",
        boxSizing: "border-box",
        paddingInline: tokens.spacing["2"] ?? 8,
        paddingBlock: tokens.spacing["1"] ?? 4,
        borderRadius: tokens.radii.sm,
        backgroundColor: statusBg,
      },
      iconWrapStyle: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        animation,
      },
      nameStyle: {
        flexShrink: 1,
        minWidth: 0,
        overflowWrap: "anywhere",
        fontFamily: monoFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
        color: statusColor,
      },
      statusTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: statusColor,
      },
    };
  }

  static resolve(input: StreamingMessageStyleInput): StreamingMessageStyles {
    const {
      tokens,
      config,
      scheme,
      state,
      reasoningExpanded,
      reasoningTransition,
      actionsEntered,
      style,
    } = input;
    const schemeTokens = tokens[scheme];
    const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
      config.interaction.focusRing,
      schemeTokens,
    );

    let positiveBg = "transparent";
    if (state.selectedFeedback === "positive") {
      positiveBg = schemeTokens.ramps.success.step3;
    } else if (state.hoveredAction === "positive") {
      positiveBg = TonalFillResolver.resolve(schemeTokens);
    }

    let negativeBg = "transparent";
    if (state.selectedFeedback === "negative") {
      negativeBg = schemeTokens.ramps.danger.step3;
    } else if (state.hoveredAction === "negative") {
      negativeBg = TonalFillResolver.resolve(schemeTokens);
    }

    const baseActionButtonStyle: PrimitiveStyle = {
      display: "inline-flex",
      alignItems: "center",
      gap: tokens.spacing["1"] ?? 4,
      paddingInline: tokens.spacing["2"] ?? 8,
      paddingBlock: tokens.spacing["1"] ?? 4,
      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
      borderWidth: 0,
      outlineStyle: "none",
      cursor: "pointer",
      transition: state.reducedMotion
        ? undefined
        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };

    const positiveIconColor =
      state.selectedFeedback === "positive"
        ? schemeTokens.ramps.success.step11
        : schemeTokens.foregroundMuted;
    const negativeIconColor =
      state.selectedFeedback === "negative"
        ? schemeTokens.ramps.danger.step11
        : schemeTokens.foregroundMuted;

    return {
      mutedColor: schemeTokens.foregroundMuted,
      positiveIconColor,
      negativeIconColor,
      frameStyle: {
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["3"] ?? 12,
        padding: tokens.spacing["4"] ?? 16,
        width: "100%",
        boxSizing: "border-box",
        ...style,
      },
      reasoningCardStyle: {
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["2"] ?? 8,
        padding: tokens.spacing["2"] ?? 8,
        borderRadius: CornerRadiusResolver.fit(tokens.radii.md, tokens.spacing["2"] ?? 8),
        backgroundColor: TonalFillResolver.resolve(schemeTokens),
      },
      reasoningToggleStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderWidth: 0,
        backgroundColor: "transparent",
        padding: 0,
        cursor: "pointer",
      },
      reasoningLabelStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        color: schemeTokens.foregroundMuted,
      },
      reasoningChevronStyle: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        transform: state.reasoningExpanded ? "rotate(180deg)" : "rotate(0deg)",
        transition: state.reducedMotion
          ? undefined
          : "transform var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      reasoningGridStyle: {
        display: "grid",
        gridTemplateRows: reasoningExpanded ? "1fr" : "0fr",
        opacity: reasoningExpanded ? 1 : 0,
        transition: reasoningTransition,
      },
      reasoningInnerStyle: { overflow: "hidden", minHeight: 0 },
      reasoningBodyStyle: {
        margin: 0,
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
        color: schemeTokens.foregroundMuted,
        whiteSpace: "pre-wrap",
      },
      toolsRowStyle: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        gap: tokens.spacing["2"] ?? 8,
      },
      contentBoxStyle: {
        display: "block",
        animation: state.reducedMotion
          ? undefined
          : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
      },
      contentTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.sm.fontSize,
        lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
        color: schemeTokens.foreground,
        whiteSpace: "pre-wrap",
      },
      cursorStyle: {
        display: "inline-block",
        width: 2,
        height: "1.05em",
        verticalAlign: "-0.14em",
        marginInlineStart: 2,
        borderRadius: 1,
        backgroundColor: schemeTokens.ramps.brand.step9,
        animation: state.reducedMotion
          ? undefined
          : "vx-pulse-soft 1.1s var(--vx-motion-ease-standard) infinite",
      },
      citationsRowStyle: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        gap: tokens.spacing["2"] ?? 8,
      },
      citationButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        gap: tokens.spacing["1"] ?? 4,
        paddingInline: tokens.spacing["2"] ?? 8,
        paddingBlock: tokens.spacing["0.5"] ?? 2,
        borderRadius: tokens.radii.full,
        ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.ramps.brand.step7),
        backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
        cursor: "pointer",
      },
      citationLabelStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        color: schemeTokens.ramps.brand.step11,
      },
      actionsBarStyle: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: tokens.spacing["2"] ?? 8,
        paddingTop: tokens.spacing["2"] ?? 8,
        borderWidth: 0,
        borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
        borderStyle: "solid",
        borderTopColor: schemeTokens.borderSubtle,
        opacity: actionsEntered ? 1 : 0,
        transform: actionsEntered ? "translate3d(0, 0, 0)" : "translate3d(0, 4px, 0)",
        transition: state.reducedMotion
          ? undefined
          : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      copyButtonStyle: {
        ...baseActionButtonStyle,
        backgroundColor:
          state.hoveredAction === "copy" ? TonalFillResolver.resolve(schemeTokens) : "transparent",
        boxShadow: state.focusedAction === "copy" ? focusRingShadow : undefined,
      },
      regenerateButtonStyle: {
        ...baseActionButtonStyle,
        backgroundColor:
          state.hoveredAction === "regenerate"
            ? TonalFillResolver.resolve(schemeTokens)
            : "transparent",
        boxShadow: state.focusedAction === "regenerate" ? focusRingShadow : undefined,
      },
      feedbackGroupStyle: {
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["1"] ?? 4,
      },
      positiveButtonStyle: {
        ...baseActionButtonStyle,
        backgroundColor: positiveBg,
        boxShadow: state.focusedAction === "positive" ? focusRingShadow : undefined,
      },
      positiveTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: positiveIconColor,
        ...UiLabelStyleResolver.resolveButton(config),
      },
      negativeButtonStyle: {
        ...baseActionButtonStyle,
        backgroundColor: negativeBg,
        boxShadow: state.focusedAction === "negative" ? focusRingShadow : undefined,
      },
      negativeTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: negativeIconColor,
        ...UiLabelStyleResolver.resolveButton(config),
      },
      actionTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
        ...UiLabelStyleResolver.resolveButton(config),
      },
    };
  }

  resolve(input: StreamingMessageStyleInput): StreamingMessageStyles {
    return StreamingMessageStyleResolver.resolve(input);
  }
}
