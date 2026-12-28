import { BaseStyleResolver } from "@voloux/ui/core";
import { TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ChatThreadStyleInput } from "../types/chat_thread_style_input.js";
import type { ChatThreadStyles } from "../types/chat_thread_styles.js";

export class ChatThreadStyleResolver extends BaseStyleResolver<
  ChatThreadStyleInput,
  ChatThreadStyles
> {
  static resolveMessageWrapperStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly isFirstInGroup: boolean;
    readonly index: number;
    readonly isNewMessage: boolean;
    readonly reducedMotion: boolean;
  }): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "column",
      gap: options.tokens.spacing["1"] ?? 4,
      marginTop:
        options.isFirstInGroup && options.index > 0 ? (options.tokens.spacing["2"] ?? 8) : 0,
      animation:
        options.isNewMessage && !options.reducedMotion
          ? "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both"
          : undefined,
    };
  }

  static resolveMessageAlignmentStyle(tokens: CompiledTokenSet, isOwn: boolean): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "column",
      alignItems: isOwn ? "flex-end" : "flex-start",
      gap: tokens.spacing["1"] ?? 4,
    };
  }

  static resolveReplyButtonStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly scheme: "light" | "dark";
    readonly visible: boolean;
    readonly reducedMotion: boolean;
  }): PrimitiveStyle {
    const schemeTokens = options.tokens[options.scheme];
    return {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      paddingInline: options.tokens.spacing["2"] ?? 8,
      paddingBlock: options.tokens.spacing["1"] ?? 4,
      borderRadius: ButtonRadiusResolver.resolve(options.tokens, "sm"),
      ...BorderStyleResolver.resolve(options.tokens, schemeTokens, schemeTokens.borderSubtle),
      backgroundColor: "transparent",
      color: schemeTokens.foregroundMuted,
      cursor: "pointer",
      opacity: options.visible ? 1 : 0,
      transition: options.reducedMotion
        ? undefined
        : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };
  }

  static resolveTypingDotStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly scheme: "light" | "dark";
    readonly dotIndex: number;
    readonly reducedMotion: boolean;
  }): PrimitiveStyle {
    const schemeTokens = options.tokens[options.scheme];
    return {
      width: 6,
      height: 6,
      borderRadius: options.tokens.radii.full,
      backgroundColor: schemeTokens.foregroundMuted,
      animation: options.reducedMotion
        ? undefined
        : `vx-bounce-dot 1.1s ease-in-out ${String(options.dotIndex * 160)}ms infinite`,
    };
  }

  static resolve(input: ChatThreadStyleInput): ChatThreadStyles {
    const { tokens, config, scheme, state, typingEntered, jumpEntered, style } = input;
    const schemeTokens = tokens[scheme];
    const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");

    return {
      sansFont,
      ownBubbleBackground: schemeTokens.ramps.brand.step9,
      ownBubbleForeground: schemeTokens.ramps.brand.onSolid,
      otherBubbleBackground: TonalFillResolver.resolve(schemeTokens),
      otherBubbleForeground: schemeTokens.foreground,
      brandAccentColor: schemeTokens.ramps.brand.step11,
      mutedColor: schemeTokens.foregroundMuted,
      dangerColor: schemeTokens.ramps.danger.step11,
      rootStyle: {
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["2"] ?? 8,
        width: "100%",
        boxSizing: "border-box",
        ...style,
      },
      emptyFrameStyle: {
        paddingBlock: tokens.spacing["6"] ?? 24,
        paddingInline: tokens.spacing["4"] ?? 16,
        textAlign: "center",
      },
      emptyTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.sm.fontSize,
        lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
        color: schemeTokens.foregroundMuted,
      },
      dateDividerRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["3"] ?? 12,
        marginBlock: tokens.spacing["2"] ?? 8,
      },
      dateDividerLineStyle: {
        flex: 1,
        height: BorderStyleResolver.resolveWidth(tokens),
        backgroundColor: schemeTokens.borderSubtle,
      },
      dateDividerTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
        color: schemeTokens.foregroundMuted,
      },
      senderNameStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
        color: schemeTokens.foregroundMuted,
        paddingInline: tokens.spacing["1"] ?? 4,
      },
      bubbleRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-end",
        gap: tokens.spacing["2"] ?? 8,
        maxWidth: "82%",
      },
      replyTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
        ...UiLabelStyleResolver.resolveButton(config),
      },
      metaRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["2"] ?? 8,
        paddingInline: tokens.spacing["1"] ?? 4,
      },
      timestampStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foregroundMuted,
      },
      receiptWrapStyle: {
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["1"] ?? 4,
      },
      typingContainerStyle: {
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["2"] ?? 8,
        paddingInline: tokens.spacing["3"] ?? 12,
        paddingBlock: tokens.spacing["2"] ?? 8,
        borderRadius: tokens.radii.lg,
        backgroundColor: TonalFillResolver.resolve(schemeTokens),
        alignSelf: "flex-start",
        opacity: typingEntered ? 1 : 0,
        transform: typingEntered
          ? "translate3d(0, 0, 0) scale(1)"
          : "translate3d(0, 6px, 0) scale(0.96)",
        transition: state.reducedMotion
          ? undefined
          : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      typingDotsRowStyle: {
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
      },
      typingTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
      },
      jumpWrapStyle: {
        display: "flex",
        justifyContent: "center",
        paddingTop: tokens.spacing["2"] ?? 8,
        opacity: jumpEntered ? 1 : 0,
        transform: jumpEntered
          ? "translate3d(0, 0, 0) scale(1)"
          : "translate3d(0, 8px, 0) scale(0.94)",
        transition: state.reducedMotion
          ? undefined
          : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      jumpButtonStyle: {
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["2"] ?? 8,
        paddingInline: tokens.spacing["3"] ?? 12,
        paddingBlock: tokens.spacing["2"] ?? 8,
        borderRadius: ButtonRadiusResolver.resolveRound(tokens),
        ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.ramps.brand.step7),
        backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
        color: schemeTokens.ramps.brand.step11,
        cursor: "pointer",
      },
      jumpTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.ramps.brand.step11,
        ...UiLabelStyleResolver.resolveButton(config),
      },
    };
  }

  resolve(input: ChatThreadStyleInput): ChatThreadStyles {
    return ChatThreadStyleResolver.resolve(input);
  }
}
