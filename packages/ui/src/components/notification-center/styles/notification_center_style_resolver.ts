import { BaseStyleResolver } from "@voloux/ui/core";

import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { NotificationCenterStyleInput } from "../types/notification_center_style_input.js";
import type { NotificationCenterStyles } from "../types/notification_center_styles.js";

export class NotificationCenterStyleResolver extends BaseStyleResolver<
  NotificationCenterStyleInput,
  NotificationCenterStyles
> {
  static readonly instance = new NotificationCenterStyleResolver();

  resolve(input: NotificationCenterStyleInput): NotificationCenterStyles {
    const { config, tokens, scheme, unreadCount, refreshing, pullDistance, reducedMotion, style } =
      input;
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const semibold = FontWeightStyleResolver.resolve(config.typography.weights.semibold);
    const medium = FontWeightStyleResolver.resolve(config.typography.weights.medium);
    const space1 = tokens.spacing["1"] ?? 4;
    const space2 = tokens.spacing["2"] ?? 8;
    const space25 = tokens.spacing["2.5"] ?? 10;
    const space3 = tokens.spacing["3"] ?? 12;
    const space4 = tokens.spacing["4"] ?? 16;
    const space8 = tokens.spacing["8"] ?? 32;

    const resolveFilterTabStyle = (selected: boolean, indicatorReady: boolean): PrimitiveStyle => ({
      position: "relative",
      zIndex: 1,
      display: "inline-flex",
      alignItems: "center",
      paddingInline: space25,
      paddingBlock: space1,
      borderRadius: tokens.radii.sm,
      borderWidth: 0,
      backgroundColor: selected && !indicatorReady ? schemeTokens.canvas : "transparent",
      boxShadow: selected && !indicatorReady ? "0 1px 2px rgba(0, 0, 0, 0.14)" : undefined,
      cursor: "pointer",
      transition: reducedMotion
        ? undefined
        : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    });

    const resolveFilterTabTextStyle = (selected: boolean): PrimitiveStyle => ({
      fontFamily: sansFont,
      fontSize: tokens.typography.xs.fontSize,
      fontWeight: selected ? semibold : medium,
      color: selected ? schemeTokens.foreground : schemeTokens.foregroundMuted,
    });

    return {
      frameStyle: {
        display: "flex",
        flexDirection: "column",
        width: "100%",
        boxSizing: "border-box",
        overflow: "hidden",
        ...style,
      },
      regionStyle: { display: "flex", flexDirection: "column", width: "100%" },
      headerRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingInline: space4,
        paddingBlock: space3,
        borderWidth: 0,
        borderBottomWidth: 1,
        borderStyle: "solid",
        borderBottomColor: schemeTokens.borderSubtle,
        gap: space2,
      },
      titleGroupStyle: { display: "flex", flexDirection: "row", alignItems: "center", gap: space2 },
      titleTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.md.fontSize,
        fontWeight: semibold,
        color: schemeTokens.foreground,
      },
      unreadBadgeStyle: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minWidth: 20,
        paddingInline: 6,
        paddingBlock: 2,
        borderRadius: tokens.radii.full,
        backgroundColor:
          unreadCount > 0 ? schemeTokens.ramps.brand.step9 : schemeTokens.ramps.neutral.step3,
      },
      unreadBadgeTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: semibold,
        fontVariantNumeric: "tabular-nums",
        color: unreadCount > 0 ? schemeTokens.ramps.brand.onSolid : schemeTokens.foregroundMuted,
      },
      controlsRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: space2,
      },
      filterListStyle: {
        position: "relative",
        display: "inline-flex",
        flexDirection: "row",
        padding: 3,
        borderRadius: tokens.radii.md,
        backgroundColor: schemeTokens.ramps.neutral.step3,
        gap: 2,
      },
      filterIndicatorBaseStyle: {
        position: "absolute",
        top: 0,
        left: 0,
        borderRadius: tokens.radii.sm,
        backgroundColor: schemeTokens.canvas,
        boxShadow:
          scheme === "dark" ? "0 1px 2px rgba(0, 0, 0, 0.32)" : "0 1px 2px rgba(0, 0, 0, 0.08)",
        boxSizing: "border-box",
        pointerEvents: "none",
        zIndex: 0,
      },
      markAllButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        paddingInline: space2,
        paddingBlock: space1,
        borderRadius: tokens.radii.sm,
        borderWidth: 0,
        backgroundColor: "transparent",
        cursor: "pointer",
      },
      markAllTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: medium,
        color: schemeTokens.ramps.brand.step11,
      },
      pullRefreshStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: space2,
        height: refreshing ? 36 : Math.max(24, Math.round(pullDistance)),
        borderWidth: 0,
        borderBottomWidth: 1,
        borderStyle: "solid",
        borderBottomColor: schemeTokens.borderSubtle,
        backgroundColor: schemeTokens.ramps.neutral.step2,
      },
      pullRefreshTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
      },
      emptyBoxStyle: {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        paddingBlock: space8,
        paddingInline: space4,
        gap: space1,
        textAlign: "center",
      },
      emptyTitleTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.sm.fontSize,
        fontWeight: semibold,
        color: schemeTokens.foreground,
      },
      emptyDescriptionTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
      },
      listColumnStyle: { display: "flex", flexDirection: "column" },
      categoryHeaderStyle: {
        paddingInline: space4,
        paddingBlock: space1,
        backgroundColor: schemeTokens.ramps.neutral.step2,
        borderWidth: 0,
        borderBottomWidth: 1,
        borderStyle: "solid",
        borderBottomColor: schemeTokens.borderSubtle,
      },
      categoryTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: semibold,
        color: schemeTokens.foregroundMuted,
      },
      groupListStyle: {
        listStyle: "none",
        margin: 0,
        padding: 0,
        display: "flex",
        flexDirection: "column",
      },
      resolveFilterTabStyle,
      resolveFilterTabTextStyle,
    };
  }
}
