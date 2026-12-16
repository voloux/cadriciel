import { useCallback, useMemo, useState } from "react";

import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MediaPrimitive,
  PressablePrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ImageProps } from "../types/image-props.js";

export function Image(props: ImageProps): ReactElement {
  const {
    src,
    alt,
    aspectRatio,
    fit = "cover",
    width = "100%",
    height,
    placeholderColor,
    radius,
    fallback,
    loading = "lazy",
    decorative = false,
    onPress,
    onLoad,
    onError,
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
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);

  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled: onPress === undefined,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });

  const hasError = erroredSrc === src || src.length === 0;
  const isLoaded = loadedSrc === src;

  const handleLoad = useCallback((): void => {
    setLoadedSrc(src);
    if (onLoad !== undefined) {
      onLoad();
    }
  }, [src, onLoad]);

  const handleError = useCallback((): void => {
    setErroredSrc(src);
    if (onError !== undefined) {
      onError();
    }
  }, [src, onError]);

  const resolvedRadius = radius ?? tokens.radii.md;
  const resolvedPlaceholder = placeholderColor ?? schemeTokens.ramps.neutral.step3;
  const shimmerHighlight = schemeTokens.ramps.neutral.step4;
  const showShimmer = !isLoaded && !hasError && !reducedMotion;

  const frameStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "block",
      overflow: "hidden",
      width,
      height,
      aspectRatio: aspectRatio !== undefined ? String(aspectRatio) : undefined,
      borderRadius: resolvedRadius,
      backgroundColor: resolvedPlaceholder,
      ...(showShimmer
        ? {
            backgroundImage: `linear-gradient(90deg, ${resolvedPlaceholder} 25%, ${shimmerHighlight} 50%, ${resolvedPlaceholder} 75%)`,
            backgroundSize: "200% 100%",
            animation: "vx-shimmer 1.6s ease-in-out infinite",
          }
        : {}),
      boxSizing: "border-box",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [
    width,
    height,
    aspectRatio,
    resolvedRadius,
    resolvedPlaceholder,
    shimmerHighlight,
    showShimmer,
    style,
  ]);

  const mediaNode = hasError ? (
    <Box
      as={onPress !== undefined ? "span" : "div"}
      style={{
        width: "100%",
        height: "100%",
        minHeight: 48,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing["3"] ?? 12,
        boxSizing: "border-box",
      }}
      testId={testId !== undefined ? `${testId}-fallback` : undefined}
    >
      {fallback !== undefined ? (
        fallback
      ) : (
        <Box
          ariaHidden={decorative ? true : undefined}
          as="span"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: tokens.spacing["1.5"] ?? 6,
          }}
          testId={testId !== undefined ? `${testId}-fallback-default` : undefined}
        >
          <Icon color={schemeTokens.foregroundMuted} name="image-alt" size={20} />
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: tokens.typography.xs.fontSize,
              color: schemeTokens.foregroundMuted,
              textAlign: "center",
            }}
          >
            {alt.length > 0 ? alt : "Image unavailable"}
          </TextPrimitive>
        </Box>
      )}
    </Box>
  ) : (
    <MediaPrimitive
      alt={alt}
      decorative={decorative}
      height="100%"
      loading={loading}
      objectFit={fit}
      onError={handleError}
      onLoad={handleLoad}
      src={src}
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        opacity: isLoaded ? 1 : 0,
        filter: !isLoaded && !reducedMotion ? "blur(8px)" : "blur(0px)",
        transform: !isLoaded && !reducedMotion ? "scale(1.03)" : "scale(1)",
        transition: reducedMotion
          ? undefined
          : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-enter), filter var(--vx-motion-duration-base) var(--vx-motion-ease-enter), transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)",
      }}
      testId={testId !== undefined ? `${testId}-media` : undefined}
      width="100%"
    />
  );

  if (onPress !== undefined) {
    return (
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        style={{ display: "block", width, height }}
        tier="micro"
        translateY={pressMotion.translateY}
      >
        <PressablePrimitive
          ariaLabel={ariaLabel ?? alt}
          id={id}
          onBlur={() => {
            setFocused(false);
          }}
          onFocus={() => {
            setFocused(shouldShowFocusRing());
          }}
          onHoverIn={() => {
            setHovered(true);
          }}
          onHoverOut={() => {
            setHovered(false);
            setPressed(false);
          }}
          onPress={onPress}
          onPressIn={() => {
            setPressed(true);
          }}
          onPressOut={() => {
            setPressed(false);
          }}
          ref={ref}
          style={{
            ...frameStyle,
            borderWidth: 0,
            padding: 0,
            cursor: "pointer",
            outline: "none",
            ...(focused ? { boxShadow: focusRingShadow } : {}),
          }}
          testId={testId}
          type="button"
        >
          {mediaNode}
        </PressablePrimitive>
      </MotionView>
    );
  }

  return (
    <Box id={id} ref={ref} style={frameStyle} testId={testId}>
      {mediaNode}
    </Box>
  );
}
