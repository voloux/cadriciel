import { BaseStyleResolver } from "@voloux/ui/core";
import { BackdropColorResolver } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { FontWeightStyleResolver, PaintStyleResolver } from "../../../shared/index.js";
import { avatarSizeMap } from "../constants/avatar_size_map.js";
import { resolveAvatarRadius } from "../utils/resolve_avatar_radius.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

import type { AvatarPresence } from "../types/avatar_presence.js";
import type { AvatarStyleInput } from "../types/avatar_style_input.js";
import type { AvatarStyles } from "../types/avatar_styles.js";

export class AvatarStyleResolver extends BaseStyleResolver<AvatarStyleInput, AvatarStyles> {
  static resolvePresenceColor(presence: AvatarPresence, ramps: SchemeTokenSet["ramps"]): string {
    if (presence === "online") {
      return ramps.success.step9;
    }
    if (presence === "busy") {
      return ramps.danger.step9;
    }
    if (presence === "away") {
      return ramps.warning.step9;
    }
    return ramps.neutral.step7;
  }

  static resolve(input: AvatarStyleInput): AvatarStyles {
    const { tokens, config, scheme, state, fillInk } = input;
    const given = input.given ?? PaintStyleResolver.split(undefined);
    const { boxShadow, ...discPaint } = given.paint;
    const schemeTokens = tokens[scheme];
    const metrics = avatarSizeMap[state.size];
    const givenRadius =
      typeof discPaint.borderRadius === "number" ? discPaint.borderRadius : undefined;
    const borderRadius =
      givenRadius ?? resolveAvatarRadius(state.resolvedShape, state.size, tokens.radii);
    const ramp = schemeTokens.ramps[state.resolvedTone];
    const ink =
      given.paint.color ?? (given.fill === undefined ? undefined : fillInk) ?? ramp.step11;
    const outerDimension = state.storyRing ? metrics.dimension + 6 : metrics.dimension;
    let outerRadius = borderRadius;
    if (givenRadius !== undefined) {
      outerRadius = givenRadius + (outerDimension - metrics.dimension) / 2;
    } else if (state.resolvedShape !== "circle" && state.resolvedShape !== "square") {
      outerRadius = Math.min(tokens.radii.full, borderRadius + 3);
    }

    const baseRootStyle: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: outerDimension,
      height: outerDimension,
      borderRadius: outerRadius,
      boxSizing: "border-box",
      flexShrink: 0,
      padding: state.storyRing ? 2 : 0,
      borderWidth: state.storyRing ? 2 : 0,
      borderStyle: state.storyRing ? "solid" : undefined,
      borderColor: state.storyRing ? schemeTokens.ramps.brand.step9 : "transparent",
      transform:
        state.hovered &&
        !state.reducedMotion &&
        (state.storyRing || given.outer.cursor === "pointer")
          ? "translateY(-1px) scale(1.03)"
          : undefined,
      transition: state.reducedMotion
        ? undefined
        : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
    };

    const rootStyle: PrimitiveStyle = {
      ...baseRootStyle,
      ...(givenRadius === undefined ? given.corners : {}),
      ...(boxShadow === undefined ? {} : { boxShadow }),
      ...given.outer,
    };

    const discStyle: PrimitiveStyle = {
      position: "relative",
      width: metrics.dimension,
      height: metrics.dimension,
      borderRadius,
      overflow: "hidden",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", state.resolvedTone),
      color: ramp.step11,
      borderWidth: 1,
      borderStyle: "solid",
      borderColor: ramp.step5,
      boxSizing: "border-box",
      ...discPaint,
    };

    const initialsStyle: PrimitiveStyle = {
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontSize: metrics.fontSize,
      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
      letterSpacing: "0.02em",
      lineHeight: 1,
      color: ink,
      userSelect: "none",
    };

    const imageStyle: PrimitiveStyle = {
      position: "absolute",
      inset: 0,
      width: "100%",
      height: "100%",
      display: "block",
      opacity: state.isImageLoaded || state.reducedMotion ? 1 : 0,
      transition: state.reducedMotion
        ? undefined
        : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
    };

    const presenceColor =
      state.presence !== undefined
        ? AvatarStyleResolver.resolvePresenceColor(state.presence, schemeTokens.ramps)
        : undefined;

    const presenceStyle: PrimitiveStyle | undefined =
      presenceColor !== undefined
        ? {
            position: "absolute",
            insetInlineEnd: 0,
            bottom: 0,
            width: metrics.presenceSize,
            height: metrics.presenceSize,
            borderRadius: tokens.radii.full,
            backgroundColor: presenceColor,
            borderWidth: 2,
            borderStyle: "solid",
            borderColor: BackdropColorResolver.resolve(schemeTokens),
            boxSizing: "border-box",
          }
        : undefined;

    const pulseRingStyle: PrimitiveStyle | undefined =
      presenceColor !== undefined &&
      state.presence === "online" &&
      state.pulse &&
      !state.reducedMotion
        ? {
            position: "absolute",
            inset: -3,
            borderRadius: tokens.radii.full,
            borderWidth: 2,
            borderStyle: "solid",
            borderColor: presenceColor,
            pointerEvents: "none",
            animation: "vx-pulse-ring 1.8s var(--vx-motion-ease-standard) infinite",
          }
        : undefined;

    return {
      dimension: metrics.dimension,
      fallbackIconSize: Math.round(metrics.dimension * 0.55),
      fallbackColor: ink,
      rootStyle,
      discStyle,
      initialsStyle,
      imageStyle,
      presenceStyle,
      pulseRingStyle,
    };
  }

  resolve(input: AvatarStyleInput): AvatarStyles {
    return AvatarStyleResolver.resolve(input);
  }
}
