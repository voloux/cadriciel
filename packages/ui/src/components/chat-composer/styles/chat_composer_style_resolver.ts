import { BaseStyleResolver } from "@voloux/ui/core";
import { TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  ComponentTokenOverrideResolver,
  FontWeightStyleResolver,
} from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ChatComposerStyleInput } from "../types/chat_composer_style_input.js";
import type { ChatComposerStyles } from "../types/chat_composer_styles.js";

export class ChatComposerStyleResolver extends BaseStyleResolver<
  ChatComposerStyleInput,
  ChatComposerStyles
> {
  static resolveSuggestionStyles(options: {
    readonly tokens: CompiledTokenSet;
    readonly config: ResolvedVolouxConfig;
    readonly scheme: "light" | "dark";
    readonly isHighlighted: boolean;
  }): {
    readonly buttonStyle: PrimitiveStyle;
    readonly labelStyle: PrimitiveStyle;
    readonly descriptionStyle: PrimitiveStyle;
  } {
    const { tokens, config, scheme, isHighlighted } = options;
    const schemeTokens = tokens[scheme];
    const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    return {
      buttonStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing["2"] ?? 8,
        flexShrink: 0,
        paddingInline: tokens.spacing["2"] ?? 8,
        paddingBlock: tokens.spacing["2"] ?? 8,
        borderRadius: ComponentTokenOverrideResolver.resolveRowRadius(
          tokens,
          "popoverRadius",
          tokens.radii.md,
          tokens.spacing["1"] ?? 4,
        ),
        borderWidth: 0,
        backgroundColor: isHighlighted
          ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
          : "transparent",
        cursor: "pointer",
        textAlign: "start",
      },
      labelStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.sm.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
        color: isHighlighted ? schemeTokens.ramps.brand.step11 : schemeTokens.foreground,
      },
      descriptionStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
      },
    };
  }

  static resolveAttachmentChipStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly scheme: "light" | "dark";
    readonly isDragged: boolean;
    readonly isDropTarget: boolean;
    readonly canReorder: boolean;
  }): PrimitiveStyle {
    const { tokens, scheme, isDragged, isDropTarget, canReorder } = options;
    const schemeTokens = tokens[scheme];
    return {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      gap: tokens.spacing["2"] ?? 8,
      paddingInline: tokens.spacing["2"] ?? 8,
      paddingBlock: tokens.spacing["1"] ?? 4,
      borderRadius: tokens.radii.md,
      borderWidth: 1,
      borderStyle: "solid",
      borderColor: isDropTarget ? schemeTokens.ramps.brand.step9 : "transparent",
      backgroundColor: TonalFillResolver.resolve(schemeTokens),
      opacity: isDragged ? 0.6 : 1,
      cursor: canReorder ? "grab" : undefined,
      userSelect: canReorder ? "none" : undefined,
    };
  }

  static resolve(input: ChatComposerStyleInput): ChatComposerStyles {
    const { tokens, config, scheme, state, suggestionsEntered, maxRows, style } = input;
    const schemeTokens = tokens[scheme];
    const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");

    // One line of text is as tall as the buttons next to it, so that it sits level with them.
    const buttonSize = tokens.controlHeights.sm;
    const { lineHeight } = tokens.typography.sm;
    const inputPadding = Math.max(0, (buttonSize - lineHeight) / 2);

    let submitBackground = TonalFillResolver.resolve(schemeTokens, "medium");
    let submitIconColor = schemeTokens.foregroundMuted;
    let submitIconKey = "idle";
    if (state.streaming) {
      submitBackground = schemeTokens.ramps.danger.step9;
      submitIconColor = schemeTokens.ramps.danger.onSolid;
      submitIconKey = "stop";
    } else if (state.canSend) {
      submitBackground = schemeTokens.ramps.brand.step9;
      submitIconColor = schemeTokens.ramps.brand.onSolid;
      submitIconKey = "active";
    }

    return {
      mutedColor: schemeTokens.foregroundMuted,
      voiceIconColor: state.isRecording
        ? schemeTokens.ramps.danger.step11
        : schemeTokens.foregroundMuted,
      submitIconColor,
      submitIconKey,
      rootStyle: {
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["2"] ?? 8,
        width: "100%",
        boxSizing: "border-box",
        ...style,
      },
      suggestionsPanelStyle: {
        opacity: suggestionsEntered ? 1 : 0,
        transform: suggestionsEntered
          ? "translate3d(0, 0, 0) scale(1)"
          : "translate3d(0, 4px, 0) scale(0.97)",
        transition: state.reducedMotion
          ? undefined
          : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      suggestionsFrameStyle: {
        display: "flex",
        flexDirection: "column",
        padding: tokens.spacing["1"] ?? 4,
        gap: tokens.spacing["1"] ?? 4,
        boxSizing: "border-box",
        overflowY: "auto",
      },
      composerFrameStyle: {
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["2"] ?? 8,
        padding: tokens.spacing["3"] ?? 12,
        cursor: state.disabled ? undefined : "text",
        borderColor: state.dragOverFiles ? schemeTokens.ramps.brand.step9 : undefined,
      },
      attachmentsRowStyle: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        gap: tokens.spacing["2"] ?? 8,
        cursor: "default",
      },
      attachmentTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foreground,
      },
      removeAttachmentBtnStyle: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing["0.5"] ?? 2,
        borderWidth: 0,
        backgroundColor: "transparent",
        cursor: "pointer",
      },
      inputRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-end",
        gap: tokens.spacing["2"] ?? 8,
      },
      inputStyle: {
        flex: 1,
        width: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        minHeight: lineHeight + 2 * inputPadding,
        maxHeight: maxRows * lineHeight + 2 * inputPadding,
        paddingBlock: inputPadding,
        paddingInline: 0,
        resize: "none",
        fontFamily: sansFont,
        fontSize: tokens.typography.sm.fontSize,
        lineHeight: `${String(lineHeight)}px`,
        color: schemeTokens.foreground,
        backgroundColor: "transparent",
        borderWidth: 0,
        outline: "none",
        transition: state.reducedMotion
          ? undefined
          : "height var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      voiceRowStyle: {
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["2"] ?? 8,
      },
      voiceCancelHintStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
        whiteSpace: "nowrap",
        transform:
          state.voiceSlideOffset !== 0
            ? `translate3d(${String(state.voiceSlideOffset)}px, 0, 0)`
            : undefined,
      },
      voiceTouchWrapStyle: { display: "inline-flex", touchAction: "none" },
      voiceButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        width: buttonSize,
        height: buttonSize,
        borderRadius: ButtonRadiusResolver.resolveRound(tokens, "sm"),
        ...BorderStyleResolver.resolve(
          tokens,
          schemeTokens,
          state.isRecording ? schemeTokens.ramps.danger.step7 : schemeTokens.borderSubtle,
        ),
        backgroundColor: state.isRecording ? schemeTokens.ramps.danger.step3 : "transparent",
        cursor: state.disabled ? "not-allowed" : "pointer",
      },
      submitButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        width: buttonSize,
        height: buttonSize,
        borderRadius: ButtonRadiusResolver.resolveRound(tokens, "sm"),
        ...BorderStyleResolver.resolveSolid(tokens, schemeTokens),
        backgroundColor: submitBackground,
        cursor: state.streaming || state.canSend ? "pointer" : "not-allowed",
        transition: state.reducedMotion
          ? undefined
          : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      submitIconWrapStyle: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        animation:
          (state.streaming || state.canSend) && !state.reducedMotion
            ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
            : undefined,
      },
    };
  }

  resolve(input: ChatComposerStyleInput): ChatComposerStyles {
    return ChatComposerStyleResolver.resolve(input);
  }
}
