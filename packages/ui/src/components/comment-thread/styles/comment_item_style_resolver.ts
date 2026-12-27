import { BaseStyleResolver } from "@voloux/ui/core";
import { TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  PillRadiusResolver,
  UiLabelStyleResolver,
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
      hasReactions,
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
      paddingBlock: space1,
      borderRadius: PillRadiusResolver.resolveChip(tokens),
      ...BorderStyleResolver.resolve(
        tokens,
        schemeTokens,
        reacted ? schemeTokens.ramps.brand.step7 : schemeTokens.borderSubtle,
      ),
      backgroundColor: reacted
        ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
        : TonalFillResolver.resolve(schemeTokens),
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

    const entranceStyle: PrimitiveStyle = {
      animation: reducedMotion
        ? undefined
        : "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) backwards",
      animationDelay: staggerDelay,
    };

    // A resolved comment steps back through its text color. Fading the whole card would also fade
    // the button that reopens it, and leave small text unreadable.
    const contentColor = resolved ? schemeTokens.foregroundMuted : schemeTokens.foreground;

    return {
      itemStyle: {
        display: "flex",
        flexDirection: "column",
        gap: space2,
        paddingInlineStart: shouldIndent ? space4 : 0,
      },
      cardStyle: {
        display: "flex",
        flexDirection: "column",
        gap: space2,
        padding: depth > 0 ? space2 : space3,
        // Not on the whole item: glass has no blur below a box that fades.
        ...entranceStyle,
      },
      headerRowStyle: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: space2,
      },
      authorGroupStyle: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        flexShrink: 1,
        minWidth: 0,
        gap: space2,
      },
      authorTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.sm.fontSize,
        fontWeight: semibold,
        color: contentColor,
      },
      timestampTextStyle: {
        flexShrink: 0,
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
        paddingBlock: tokens.spacing["0.5"] ?? 2,
        borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
        ...BorderStyleResolver.resolve(
          tokens,
          schemeTokens,
          resolved ? schemeTokens.ramps.success.step7 : schemeTokens.borderSubtle,
        ),
        backgroundColor: resolved ? schemeTokens.ramps.success.step3 : "transparent",
        cursor: "pointer",
      },
      resolveIconColor: resolved ? schemeTokens.ramps.success.step11 : schemeTokens.foregroundMuted,
      resolveButtonTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: resolved ? schemeTokens.ramps.success.step11 : schemeTokens.foregroundMuted,
        ...UiLabelStyleResolver.resolveButton(config),
      },
      bodyTextStyle: {
        margin: 0,
        fontFamily: sansFont,
        fontSize: tokens.typography.sm.fontSize,
        lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
        color: contentColor,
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
        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foreground,
      },
      replyToggleButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        // Without reactions before it, the label starts below the text of the comment.
        marginInlineStart: hasReactions ? undefined : -space2,
        paddingInline: space2,
        paddingBlock: tokens.spacing["0.5"] ?? 2,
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
        ...UiLabelStyleResolver.resolveButton(config),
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
      replySubmitButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        paddingInline: space3,
        paddingBlock: space1,
        borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
        ...BorderStyleResolver.resolveSolid(tokens, schemeTokens),
        backgroundColor: schemeTokens.ramps.brand.step9,
        opacity: canSubmitReply ? 1 : config.interaction.disabledOpacity,
        cursor: canSubmitReply ? "pointer" : "not-allowed",
      },
      replySubmitTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: semibold,
        color: schemeTokens.ramps.brand.onSolid,
        ...UiLabelStyleResolver.resolveButton(config),
      },
      repliesRowStyle: { display: "flex", flexDirection: "row", gap: space2, ...entranceStyle },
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
        ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.borderSubtle),
        backgroundColor: TonalFillResolver.resolve(schemeTokens),
        cursor: "pointer",
      },
      hiddenRepliesTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: medium,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.ramps.brand.step11,
        ...UiLabelStyleResolver.resolveButton(config),
      },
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
