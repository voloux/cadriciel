import { BaseStyleResolver } from "@voloux/ui/core";
import {
  ColorSpaceController,
  ContrastGuardModel,
  TokenCompilerController,
} from "@voloux/ui/tokens";

import { ButtonRadiusResolver } from "./button_radius_resolver.js";
import { FontWeightStyleResolver } from "./font_weight_style_resolver.js";
import { UiLabelStyleResolver } from "./ui_label_style_resolver.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

import type { SegmentState } from "../types/segment_state.js";
import type { SegmentedStyleInput } from "../types/segmented_style_input.js";
import type { SegmentedStyleSet } from "../types/segmented_style_set.js";

/**
 * Compact segmented switch used inside larger components (view modes, filters, operators). One
 * definition keeps all of them alike, readable in both color schemes, and shaped like the buttons
 * next to them.
 */
export class SegmentedStyleResolver extends BaseStyleResolver<
  SegmentedStyleInput,
  SegmentedStyleSet
> {
  static readonly #TRACK_PADDING_PX = 3;

  static resolveTrackColor(schemeTokens: Pick<SchemeTokenSet, "foreground">): string {
    return ColorSpaceController.formatWithAlpha(
      ColorSpaceController.parseToOklch(schemeTokens.foreground),
      0.08,
    );
  }

  /** Muted text color for unselected segments, which has to be readable on the track itself. */
  static resolveInactiveColor(
    contrast: ResolvedVolouxConfig["color"]["contrast"],
    schemeTokens: Pick<
      SchemeTokenSet,
      "canvas" | "foreground" | "foregroundMuted" | "surface" | "surfaceRecessed"
    >,
  ): string {
    const { canvas, foregroundMuted, surface, surfaceRecessed } = schemeTokens;
    const track = SegmentedStyleResolver.resolveTrackColor(schemeTokens);
    return new ContrastGuardModel(contrast).resolveNearestReadable(
      ColorSpaceController.parseToOklch(foregroundMuted),
      [canvas, surface, surfaceRecessed].map((backdrop) =>
        ColorSpaceController.compositeOver(track, backdrop),
      ),
    );
  }

  static resolve(input: SegmentedStyleInput): SegmentedStyleSet {
    const { tokens, schemeTokens, reducedMotion } = input;
    const { config } = tokens;
    const trackRadius = ButtonRadiusResolver.resolve(tokens);
    const segmentRadius = TokenCompilerController.computeConcentricRadius(
      trackRadius,
      SegmentedStyleResolver.#TRACK_PADDING_PX,
      config.geometry.concentricRadius,
      config.geometry.concentricRadiusFloor,
    );
    const isDark = schemeTokens.scheme === "dark";
    // Layers of the text color stay visible on whatever surface the switch is placed.
    const ink = ColorSpaceController.parseToOklch(schemeTokens.foreground);
    const indicatorColor = isDark
      ? ColorSpaceController.formatWithAlpha(ink, 0.18)
      : schemeTokens.surface;
    const inactiveColor = SegmentedStyleResolver.resolveInactiveColor(
      config.color.contrast,
      schemeTokens,
    );
    const indicatorShadow = `0 0 0 1px ${schemeTokens.borderSubtle}, 0 1px 2px rgba(0, 0, 0, ${isDark ? "0.32" : "0.08"})`;

    return {
      trackStyle: {
        position: "relative",
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        padding: SegmentedStyleResolver.#TRACK_PADDING_PX,
        gap: tokens.spacing["0.5"] ?? 2,
        borderRadius: trackRadius,
        backgroundColor: SegmentedStyleResolver.resolveTrackColor(schemeTokens),
        boxSizing: "border-box",
      },
      indicatorStyle: {
        position: "absolute",
        top: 0,
        left: 0,
        borderRadius: segmentRadius,
        backgroundColor: indicatorColor,
        boxShadow: indicatorShadow,
        boxSizing: "border-box",
        pointerEvents: "none",
        zIndex: 0,
      },
      resolveSegmentStyle: (segment: SegmentState): PrimitiveStyle => {
        const drawsOwnIndicator = segment.selected && segment.hasIndicator !== true;
        let backgroundColor = "transparent";
        if (drawsOwnIndicator) {
          backgroundColor = indicatorColor;
        } else if (segment.hovered === true && !segment.selected) {
          backgroundColor = ColorSpaceController.formatWithAlpha(ink, 0.06);
        }
        return {
          position: "relative",
          zIndex: 1,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 24,
          paddingInline: tokens.spacing["2.5"] ?? 10,
          paddingBlock: tokens.spacing["0.5"] ?? 2,
          borderWidth: 0,
          borderRadius: segmentRadius,
          backgroundColor,
          boxShadow: segment.focusRingShadow ?? (drawsOwnIndicator ? indicatorShadow : undefined),
          boxSizing: "border-box",
          cursor: "pointer",
          transition: reducedMotion
            ? undefined
            : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        };
      },
      resolveSegmentTextStyle: (selected: boolean): PrimitiveStyle => ({
        fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
        fontSize: tokens.typography.xs.fontSize,
        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
        fontWeight: FontWeightStyleResolver.resolve(
          selected ? config.typography.weights.semibold : config.typography.weights.medium,
        ),
        color: selected ? schemeTokens.foreground : inactiveColor,
        whiteSpace: "nowrap",
        ...UiLabelStyleResolver.resolve(config),
      }),
    };
  }

  resolve(input: SegmentedStyleInput): SegmentedStyleSet {
    return SegmentedStyleResolver.resolve(input);
  }
}
