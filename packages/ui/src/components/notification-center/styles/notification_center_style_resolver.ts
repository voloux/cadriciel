import { BaseStyleResolver } from "@voloux/ui/core";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  HeadingTextStyleResolver,
  PillRadiusResolver,
  SegmentedStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";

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
    const space3 = tokens.spacing["3"] ?? 12;
    const space4 = tokens.spacing["4"] ?? 16;
    const space8 = tokens.spacing["8"] ?? 32;

    const segmented = SegmentedStyleResolver.resolve({ tokens, schemeTokens, reducedMotion });

    return {
      frameStyle: {
        display: "flex",
        flexDirection: "column",
        width: "100%",
        boxSizing: "border-box",
        overflow: "hidden",
        ...style,
      },
      // With a limited height the list scrolls below the header.
      regionStyle: {
        display: "flex",
        flexDirection: "column",
        flexShrink: 1,
        minHeight: 0,
        width: "100%",
      },
      headerRowStyle: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        paddingInline: space4,
        paddingBlock: space3,
        borderWidth: 0,
        borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
        borderStyle: "solid",
        borderBottomColor: schemeTokens.borderSubtle,
        gap: space2,
      },
      titleGroupStyle: { display: "flex", flexDirection: "row", alignItems: "center", gap: space2 },
      titleTextStyle: {
        ...HeadingTextStyleResolver.resolve(config, tokens.typography.md),
        fontWeight: semibold,
        color: schemeTokens.foreground,
      },
      unreadBadgeStyle: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minWidth: TextScaleResolver.resolveRoom(tokens, 20),
        paddingInline: tokens.spacing["1.5"] ?? 6,
        paddingBlock: tokens.spacing["0.5"] ?? 2,
        borderRadius: PillRadiusResolver.resolveBadge(tokens),
        backgroundColor:
          unreadCount > 0
            ? schemeTokens.ramps.brand.step9
            : TonalFillResolver.resolve(schemeTokens),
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
        flexWrap: "wrap",
        alignItems: "center",
        gap: space2,
      },
      filterListStyle: segmented.trackStyle,
      filterIndicatorBaseStyle: segmented.indicatorStyle,
      markAllButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        paddingInline: space2,
        paddingBlock: space1,
        borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
        borderWidth: 0,
        backgroundColor: "transparent",
        cursor: "pointer",
      },
      markAllTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: medium,
        color: schemeTokens.ramps.brand.step11,
        ...UiLabelStyleResolver.resolveButton(config),
      },
      pullRefreshStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: space2,
        height: refreshing ? 36 : Math.max(24, Math.round(pullDistance)),
        borderWidth: 0,
        borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
        borderStyle: "solid",
        borderBottomColor: schemeTokens.borderSubtle,
        backgroundColor: TonalFillResolver.resolve(schemeTokens),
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
      listScrollStyle: { flexGrow: 0, flexShrink: 1, minHeight: 0, width: "100%" },
      listColumnStyle: { display: "flex", flexDirection: "column" },
      categoryHeaderStyle: {
        display: "flex",
        paddingInline: space4,
        paddingBlock: tokens.spacing["1.5"] ?? 6,
        backgroundColor: TonalFillResolver.resolve(schemeTokens),
        borderWidth: 0,
        borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
        borderStyle: "solid",
        borderBottomColor: schemeTokens.borderSubtle,
      },
      categoryTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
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
      resolveFilterTabStyle: (selected: boolean, hasIndicator: boolean): PrimitiveStyle =>
        segmented.resolveSegmentStyle({ selected, hasIndicator }),
      resolveFilterTabTextStyle: segmented.resolveSegmentTextStyle,
    };
  }
}
