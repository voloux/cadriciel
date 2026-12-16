import { useCallback, useMemo, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, MediaPrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { avatarSizeMap } from "../constants/avatar-size-map.js";
import { deriveAvatarInitials } from "../utils/derive-avatar-initials.js";
import { deriveAvatarTone } from "../utils/derive-avatar-tone.js";
import { resolveAvatarRadius } from "../utils/resolve-avatar-radius.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AvatarPresence } from "../types/avatar-presence.js";
import type { AvatarProps } from "../types/avatar-props.js";

function resolvePresenceColor(
  presence: AvatarPresence,
  ramps: ReturnType<typeof useVolouxTokens>["light"]["ramps"],
): string {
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

export function Avatar(props: AvatarProps): ReactElement {
  const {
    src,
    alt,
    name = "",
    size = "md",
    shape,
    tone,
    presence,
    pulse = false,
    storyRing = false,
    decorative = false,
    ariaLabel,
    id,
    testId,
    style,
    ref,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);

  const resolvedShape = shape ?? config.defaults.avatar.shape;
  const metrics = avatarSizeMap[size];
  const borderRadius = resolveAvatarRadius(resolvedShape, size, tokens.radii);
  const showImage = src !== undefined && src.length > 0 && failedSrc !== src;
  const isImageLoaded = showImage && loadedSrc === src;
  const hasName = name.trim().length > 0;
  const initials = useMemo(() => deriveAvatarInitials(name), [name]);
  const fallbackTone = useMemo(() => deriveAvatarTone(name), [name]);
  const resolvedTone = tone ?? fallbackTone;
  const ramp = schemeTokens.ramps[resolvedTone];

  const handleImageError = useCallback((): void => {
    if (src !== undefined) {
      setFailedSrc(src);
    }
  }, [src]);

  const handleImageLoad = useCallback((): void => {
    if (src !== undefined) {
      setLoadedSrc(src);
    }
  }, [src]);

  const outerDimension = storyRing ? metrics.dimension + 6 : metrics.dimension;
  const outerRadius =
    resolvedShape === "circle" || resolvedShape === "square"
      ? borderRadius
      : Math.min(tokens.radii.full, borderRadius + 3);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: outerDimension,
      height: outerDimension,
      borderRadius: outerRadius,
      boxSizing: "border-box",
      flexShrink: 0,
      padding: storyRing ? 2 : 0,
      borderWidth: storyRing ? 2 : 0,
      borderStyle: storyRing ? "solid" : undefined,
      borderColor: storyRing ? schemeTokens.ramps.brand.step9 : "transparent",
      transform:
        hovered && !reducedMotion && (storyRing || style?.cursor === "pointer")
          ? "translateY(-1px) scale(1.03)"
          : undefined,
      transition: reducedMotion
        ? undefined
        : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [
    outerDimension,
    outerRadius,
    storyRing,
    schemeTokens.ramps.brand.step9,
    hovered,
    reducedMotion,
    style,
  ]);

  let resolvedLabel = "User avatar";
  if (ariaLabel !== undefined) {
    resolvedLabel = ariaLabel;
  } else if (alt !== undefined && alt.length > 0) {
    resolvedLabel = alt;
  } else if (hasName) {
    resolvedLabel = name.trim();
  }
  // Children of role="img" are presentational, so the presence dot's own label never reaches
  // assistive tech; fold the status into the image's name unless the caller supplied one.
  if (presence !== undefined && ariaLabel === undefined) {
    resolvedLabel = `${resolvedLabel}, ${presence}`;
  }

  const presenceColor =
    presence !== undefined ? resolvePresenceColor(presence, schemeTokens.ramps) : undefined;

  let fallbackContent: ReactElement | null = null;
  if (!showImage || !isImageLoaded) {
    fallbackContent = hasName ? (
      <TextPrimitive
        as="span"
        style={{
          fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
          fontSize: metrics.fontSize,
          fontWeight: resolveFontWeight(config.typography.weights.semibold),
          letterSpacing: "0.02em",
          lineHeight: 1,
          color: ramp.step11,
          userSelect: "none",
        }}
        testId={!showImage && testId !== undefined ? `${testId}-initials` : undefined}
      >
        {initials}
      </TextPrimitive>
    ) : (
      <Icon
        color={ramp.step11}
        name="person-fill"
        size={Math.round(metrics.dimension * 0.55)}
        testId={!showImage && testId !== undefined ? `${testId}-fallback-icon` : undefined}
      />
    );
  }

  return (
    <Box
      ariaHidden={decorative ? true : undefined}
      ariaLabel={decorative ? undefined : resolvedLabel}
      id={id}
      onPointerEnter={() => {
        setHovered(true);
      }}
      onPointerLeave={() => {
        setHovered(false);
      }}
      ref={ref}
      role={decorative ? undefined : "img"}
      style={rootStyle}
      testId={testId}
    >
      <Box
        style={{
          position: "relative",
          width: metrics.dimension,
          height: metrics.dimension,
          borderRadius,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: ramp.step3,
          color: ramp.step11,
          borderWidth: 1,
          borderStyle: "solid",
          borderColor: ramp.step5,
          boxSizing: "border-box",
        }}
        testId={testId !== undefined ? `${testId}-disc` : undefined}
      >
        {fallbackContent}
        {showImage ? (
          <MediaPrimitive
            alt={alt ?? name}
            decorative={decorative}
            height={metrics.dimension}
            objectFit="cover"
            onError={handleImageError}
            onLoad={handleImageLoad}
            src={src}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              display: "block",
              opacity: isImageLoaded || reducedMotion ? 1 : 0,
              transition: reducedMotion
                ? undefined
                : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
            }}
            testId={testId !== undefined ? `${testId}-image` : undefined}
            width={metrics.dimension}
          />
        ) : null}
      </Box>

      {presence !== undefined && presenceColor !== undefined ? (
        <Box
          ariaLabel={`Status: ${presence}`}
          role="status"
          style={{
            position: "absolute",
            insetInlineEnd: 0,
            bottom: 0,
            width: metrics.presenceSize,
            height: metrics.presenceSize,
            borderRadius: tokens.radii.full,
            backgroundColor: presenceColor,
            borderWidth: 2,
            borderStyle: "solid",
            borderColor: schemeTokens.canvas,
            boxSizing: "border-box",
          }}
          testId={testId !== undefined ? `${testId}-presence` : undefined}
        >
          {presence === "online" && pulse && !reducedMotion ? (
            <Box
              ariaHidden
              style={{
                position: "absolute",
                inset: -3,
                borderRadius: tokens.radii.full,
                borderWidth: 2,
                borderStyle: "solid",
                borderColor: presenceColor,
                pointerEvents: "none",
                animation: "vx-pulse-ring 1.8s var(--vx-motion-ease-standard) infinite",
              }}
            />
          ) : null}
        </Box>
      ) : null}
    </Box>
  );
}
