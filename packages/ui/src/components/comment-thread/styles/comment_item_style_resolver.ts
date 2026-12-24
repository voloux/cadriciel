import { BaseStyleResolver } from "@voloux/ui/core";

import {
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
} from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CommentItemStyleInput } from "../types/comment_item_style_input.js";
import type { CommentItemStyles } from "../types/comment_item_styles.js";

export class CommentItemStyleResolver extends BaseStyleResolver<
  CommentItemStyleInput,
  CommentItemStyles
> {
  static readonly instance = new CommentItemStyleResolver();

  resolve(input: CommentItemStyleInput): CommentItemStyles {
    const {
      config,
      tokens,
      scheme,
      depth,
      shouldIndent,
      resolved,
      isCollapsed,
      canSubmitReply,
      reducedMotion,
      staggerDelay,
    } = input;
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const semibold = FontWeightStyleResolver.resolve(config.typography.weights.semibold);
    const medium = FontWeightStyleResolver.resolve(config.typography.weights.medium);
    const space1 = tokens.spacing["1"] ?? 4;
    const space2 = tokens.spacing["2"] ?? 8;
    const space3 = tokens.spacing["3"] ?? 12;
    const space4 = tokens.spacing["4"] ?? 16;

    const resolveReactionButtonStyle = (reacted: boolean): PrimitiveStyle => ({
      display: "inline-flex",
      alignItems: "center",
      gap: space1,
      paddingInline: space2,
      paddingBlock: 2,
      borderRadius: tokens.radii.full,
      borderWidth: 1,
      borderStyle: "solid",
      borderColor: reacted ? schemeTokens.ramps.brand.step7 : schemeTokens.borderSubtle,
      backgroundColor: reacted ? schemeTokens.ramps.brand.step3 : schemeTokens.ramps.neutral.step2,
      cursor: "pointer",
      transition: reducedMotion
        ? undefined
        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    });

    const resolveReactionBumpStyle = (reacted: boolean): PrimitiveStyle => ({
      display: "inline-flex",
      alignItems: "center",
      animation:
        reacted && !reducedMotion
          ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
          : undefined,
    });

    return {
      itemStyle: {
        display: "flex",
        flexDirection: "column",
        gap: space2,
        paddingInlineStart: shouldIndent ? space4 : 0,
        animation: reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
        animationDelay: staggerDelay,
      },
      cardStyle: {
        display: "flex",
        flexDirection: "column",
        gap: space2,
        padding: depth > 0 ? space2 : space3,
        opacity: resolved ? 0.72 : 1,
      },
      headerRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: space2,
      },
      authorGroupStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: space2,
      },
      authorTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.sm.fontSize,
        fontWeight: semibold,
        color: schemeTokens.foreground,
      },
      timestampTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foregroundMuted,
      },
      resolvedBadgeTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: semibold,
        color: schemeTokens.ramps.success.step11,
      },
      resolveButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        gap: space1,
        paddingInline: space2,
        paddingBlock: 2,
        borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: resolved ? schemeTokens.ramps.success.step7 : schemeTokens.borderSubtle,
        backgroundColor: resolved ? schemeTokens.ramps.success.step3 : "transparent",
        cursor: "pointer",
      },
      resolveIconColor: resolved ? schemeTokens.ramps.success.step11 : schemeTokens.foregroundMuted,
      resolveButtonTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: resolved ? schemeTokens.ramps.success.step11 : schemeTokens.foregroundMuted,
      },
      bodyTextStyle: {
        margin: 0,
        fontFamily: sansFont,
        fontSize: tokens.typography.sm.fontSize,
        lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
        color: schemeTokens.foreground,
        whiteSpace: "pre-wrap",
      },
      actionsRowStyle: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: space2,
      },
      reactionTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foreground,
      },
      replyToggleButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        paddingInline: space2,
        paddingBlock: 2,
        borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
        borderWidth: 0,
        backgroundColor: "transparent",
        cursor: "pointer",
      },
      replyToggleTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: medium,
        color: schemeTokens.ramps.brand.step11,
      },
      replyComposerRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: space2,
        paddingTop: space1,
        animation: reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      },
      replyInputStyle: {
        flex: 1,
        paddingInline: space2,
        paddingBlock: space1,
        borderRadius: InputSurfaceStyleResolver.resolvePartRadius(tokens, "sm"),
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: schemeTokens.borderSubtle,
        fontFamily: sansFont,
        fontSize: tokens.typography.sm.fontSize,
        color: schemeTokens.foreground,
        backgroundColor: schemeTokens.ramps.neutral.step1,
      },
      replySubmitButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        paddingInline: space3,
        paddingBlock: space1,
        borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
        borderWidth: 0,
        backgroundColor: schemeTokens.ramps.brand.step9,
        opacity: canSubmitReply ? 1 : config.interaction.disabledOpacity,
        cursor: canSubmitReply ? "pointer" : "not-allowed",
      },
      replySubmitTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: semibold,
        color: schemeTokens.ramps.brand.onSolid,
      },
      repliesRowStyle: { display: "flex", flexDirection: "row", gap: space2 },
      railButtonStyle: {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: 14,
        borderWidth: 0,
        backgroundColor: "transparent",
        padding: 0,
        cursor: "pointer",
        flexShrink: 0,
      },
      railLineStyle: {
        width: 2,
        height: "100%",
        minHeight: 20,
        borderRadius: tokens.radii.full,
        backgroundColor: isCollapsed ? schemeTokens.ramps.brand.step7 : schemeTokens.borderSubtle,
      },
      repliesColumnStyle: { flex: 1, display: "flex", flexDirection: "column", gap: space2 },
      hiddenRepliesButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        alignSelf: "flex-start",
        paddingInline: space2,
        paddingBlock: space1,
        borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: schemeTokens.borderSubtle,
        backgroundColor: schemeTokens.ramps.neutral.step2,
        cursor: "pointer",
      },
      hiddenRepliesTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: medium,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.ramps.brand.step11,
      },
      repliesInnerStyle: { overflow: "hidden", minHeight: 0 },
      repliesListStyle: {
        listStyle: "none",
        margin: 0,
        padding: 0,
        display: "flex",
        flexDirection: "column",
        gap: space2,
      },
      resolveReactionButtonStyle,
      resolveReactionBumpStyle,
    };
  }
}
