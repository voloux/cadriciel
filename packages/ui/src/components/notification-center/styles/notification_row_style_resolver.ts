import { BaseStyleResolver } from "@voloux/ui/core";
import { BackdropColorResolver } from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FirstLineStyleResolver,
  FontWeightStyleResolver,
} from "../../../shared/index.js";

import type { NotificationRowStyleInput } from "../types/notification_row_style_input.js";
import type { NotificationRowStyles } from "../types/notification_row_styles.js";

export class NotificationRowStyleResolver extends BaseStyleResolver<
  NotificationRowStyleInput,
  NotificationRowStyles
> {
  static readonly instance = new NotificationRowStyleResolver();

  resolve(input: NotificationRowStyleInput): NotificationRowStyles {
    const {
      config,
      tokens,
      scheme,
      tone,
      read,
      selectable,
      archiving,
      rowHovered,
      showRowActions,
      hoveredButton,
      touchAction,
      isSwiping,
      swipeOffsetPx,
      isRevealingRead,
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

    const indicatorColor = schemeTokens.ramps[tone].step9;
    const dotSize = TextScaleResolver.resolve(tokens, 8);

    let rowTransform = "translate3d(0, 0, 0)";
    if (archiving && !reducedMotion) {
      rowTransform = "translate3d(16px, 0, 0)";
    } else if (swipeOffsetPx !== 0) {
      rowTransform = `translate3d(${String(swipeOffsetPx)}px, 0, 0)`;
    }

    return {
      listItemStyle: {
        position: "relative",
        overflow: "hidden",
        borderWidth: 0,
        borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
        borderStyle: "solid",
        borderBottomColor: schemeTokens.borderSubtle,
        opacity: archiving ? 0 : 1,
        animation: reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
        animationDelay: staggerDelay,
      },
      swipeBackdropStyle: {
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: isRevealingRead ? "flex-start" : "flex-end",
        paddingInline: space4,
        backgroundColor: isRevealingRead
          ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
          : schemeTokens.ramps.danger.step3,
        pointerEvents: "none",
      },
      swipeIconColor: isRevealingRead
        ? schemeTokens.ramps.brand.step11
        : schemeTokens.ramps.danger.step11,
      rowSurfaceStyle: {
        position: "relative",
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: space3,
        paddingInline: space4,
        paddingBlock: space3,
        backgroundColor: rowHovered
          ? TonalFillResolver.resolve(schemeTokens)
          : BackdropColorResolver.resolve(schemeTokens),
        touchAction,
        transform: rowTransform,
        transition:
          !isSwiping && !reducedMotion
            ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-exit) var(--vx-motion-ease-exit), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
            : undefined,
      },
      selectButtonStyle: {
        flex: 1,
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-start",
        gap: space2,
        borderWidth: 0,
        backgroundColor: "transparent",
        padding: 0,
        textAlign: "start",
        cursor: selectable ? "pointer" : "default",
      },
      unreadDotStyle: {
        position: "relative",
        width: dotSize,
        height: dotSize,
        ...FirstLineStyleResolver.resolveShape(tokens.typography.sm.lineHeight, dotSize),
        borderRadius: tokens.radii.full,
        backgroundColor: read ? "transparent" : indicatorColor,
        flexShrink: 0,
      },
      textColumnStyle: {
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["0.5"] ?? 2,
      },
      titleTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.sm.fontSize,
        lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
        fontWeight: read ? medium : semibold,
        color: schemeTokens.foreground,
      },
      descriptionTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
      },
      timestampTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foregroundMuted,
      },
      actionsRowStyle: {
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        gap: space1,
        flexShrink: 0,
        opacity: showRowActions ? 1 : 0,
        transition: reducedMotion
          ? undefined
          : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      readActionButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: TextScaleResolver.resolveRoom(tokens, 26),
        height: TextScaleResolver.resolveRoom(tokens, 26),
        borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
        borderWidth: 0,
        backgroundColor:
          hoveredButton === "read" ? TonalFillResolver.resolve(schemeTokens) : "transparent",
        cursor: "pointer",
      },
      archiveActionButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: TextScaleResolver.resolveRoom(tokens, 26),
        height: TextScaleResolver.resolveRoom(tokens, 26),
        borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
        borderWidth: 0,
        backgroundColor:
          hoveredButton === "archive" ? TonalFillResolver.resolve(schemeTokens) : "transparent",
        cursor: "pointer",
      },
      actionIconColor: schemeTokens.foregroundMuted,
    };
  }
}
