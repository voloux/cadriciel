import { useContext, useEffect, useMemo, useState } from "react";

import { MotionConfigContext } from "../context/motion-config-context.js";
import { useReducedMotion } from "../hooks/use-reduced-motion.web.js";
import { resolveMotionTiming } from "../utils/resolve-motion-timing.js";
import { supportsCssMotion } from "../utils/supports-css-motion.js";

import type { CSSProperties, ReactElement } from "react";

import type { MotionViewProps } from "../types/motion-view-props.js";

const DEFAULT_OPACITY_DURATION_MS = 160;

function buildTransformValue(
  translateX: number | undefined,
  translateY: number | undefined,
  scale: number | undefined,
  scaleX: number | undefined,
  scaleY: number | undefined,
  rotate: number | undefined,
): string | undefined {
  const hasAnyTransform =
    translateX !== undefined ||
    translateY !== undefined ||
    scale !== undefined ||
    scaleX !== undefined ||
    scaleY !== undefined ||
    rotate !== undefined;

  if (!hasAnyTransform) {
    return undefined;
  }

  const x = translateX ?? 0;
  const y = translateY ?? 0;
  const s = scale ?? 1;
  const sx = scaleX ?? 1;
  const sy = scaleY ?? 1;
  const rot = rotate ?? 0;

  const scalePart =
    scaleX !== undefined || scaleY !== undefined
      ? `scale3d(${String(s * sx)}, ${String(s * sy)}, 1)`
      : `scale(${String(s)})`;

  return `translate3d(${String(x)}px, ${String(y)}px, 0) rotate(${String(rot)}deg) ${scalePart}`;
}

export function MotionView(props: MotionViewProps): ReactElement {
  const {
    children,
    tier,
    spring,
    durationScale,
    reducedMotion,
    scale,
    scaleX,
    scaleY,
    rotate,
    delayMs,
    opacity,
    translateX,
    translateY,
    initial,
    className,
    testID,
    style,
  } = props;

  const motionConfig = useContext(MotionConfigContext);
  const systemReducedMotion = useReducedMotion();

  const resolvedTier = tier ?? "standard";
  const resolvedSpring = spring ?? motionConfig?.springs?.[resolvedTier];
  const resolvedDurationScale = durationScale ?? motionConfig?.durationScale;
  const resolvedReducedMotion = reducedMotion ?? motionConfig?.reducedMotion;

  const timing = useMemo(
    () =>
      resolveMotionTiming({
        spring: resolvedSpring,
        tier: resolvedTier,
        durationScale: resolvedDurationScale,
        reducedMotion: resolvedReducedMotion,
        systemReducedMotion,
      }),
    [
      resolvedSpring,
      resolvedTier,
      resolvedDurationScale,
      resolvedReducedMotion,
      systemReducedMotion,
    ],
  );

  const shouldAnimateInitial =
    initial !== undefined && timing.mode !== "instant" && supportsCssMotion();
  const [hasEntered, setHasEntered] = useState<boolean>(() => !shouldAnimateInitial);

  useEffect(() => {
    if (hasEntered || !shouldAnimateInitial) {
      return undefined;
    }

    if (typeof globalThis.requestAnimationFrame !== "function") {
      return undefined;
    }

    const rafId = globalThis.requestAnimationFrame(() => {
      setHasEntered(true);
    });

    return () => {
      if (typeof globalThis.cancelAnimationFrame === "function") {
        globalThis.cancelAnimationFrame(rafId);
      }
    };
  }, [hasEntered, shouldAnimateInitial]);

  const isInitialFrame = !hasEntered && shouldAnimateInitial;
  const activeOpacity = isInitialFrame ? (initial.opacity ?? opacity) : opacity;
  const activeScale = isInitialFrame ? (initial.scale ?? scale) : scale;
  const activeTranslateX = isInitialFrame ? (initial.translateX ?? translateX) : translateX;
  const activeTranslateY = isInitialFrame ? (initial.translateY ?? translateY) : translateY;
  const activeRotate = isInitialFrame ? (initial.rotate ?? rotate) : rotate;

  const computedStyle = useMemo<CSSProperties>(() => {
    const base: CSSProperties = {};

    if (activeOpacity !== undefined) {
      base.opacity = activeOpacity;
    }

    const transform = buildTransformValue(
      activeTranslateX,
      activeTranslateY,
      activeScale,
      scaleX,
      scaleY,
      activeRotate,
    );
    if (transform !== undefined) {
      base.transform = transform;
    }

    if (isInitialFrame || timing.mode === "instant") {
      base.transition = "none";
    } else if (timing.mode === "fade") {
      base.transition = `opacity ${String(timing.durationMs)}ms ${timing.cssTimingFunction}`;
    } else {
      const opacityDurationMs = Math.round(
        DEFAULT_OPACITY_DURATION_MS * (resolvedDurationScale ?? 1),
      );
      base.transition = `transform ${String(timing.durationMs)}ms ${timing.cssTimingFunction}, opacity ${String(opacityDurationMs)}ms ease-out`;
    }

    if (delayMs !== undefined && delayMs > 0 && timing.mode !== "instant" && !isInitialFrame) {
      base.transitionDelay = `${String(delayMs)}ms`;
    }

    return style !== undefined ? { ...style, ...base } : base;
  }, [
    activeOpacity,
    activeRotate,
    activeScale,
    activeTranslateX,
    activeTranslateY,
    delayMs,
    isInitialFrame,
    resolvedDurationScale,
    scaleX,
    scaleY,
    style,
    timing.cssTimingFunction,
    timing.durationMs,
    timing.mode,
  ]);

  return (
    <div
      className={className}
      data-motion-mode={timing.mode}
      data-testid={testID}
      style={computedStyle}
    >
      {children}
    </div>
  );
}
