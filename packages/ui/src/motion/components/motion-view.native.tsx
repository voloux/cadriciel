import { useContext, useEffect, useMemo, useRef } from "react";
import { Animated } from "react-native";

import { defaultMotionProfiles } from "@voloux/ui/config";

import { MotionConfigContext } from "../context/motion-config-context.js";
import { useReducedMotion } from "../hooks/use-reduced-motion.native.js";
import { resolveMotionTiming } from "../utils/resolve-motion-timing.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { MotionViewProps } from "../types/motion-view-props.js";

const WEB_ONLY_STYLE_KEYS: ReadonlySet<string> = new Set([
  "animation",
  "animationDelay",
  "animationFillMode",
  "animationPlayState",
  "transformOrigin",
  "clipPath",
  "filter",
  "gridTemplateColumns",
  "gridTemplateRows",
  "borderInlineEndStyle",
  "borderInlineStartStyle",
  "borderTopStyle",
  "borderBottomStyle",
  "borderLeftStyle",
  "borderRightStyle",
  "verticalAlign",
  "visibility",
  "perspective",
  "scrollBehavior",
  "touchAction",
  "whiteSpace",
  "userSelect",
  "cursor",
  "boxSizing",
  "outline",
  "outlineOffset",
  "wordBreak",
  "textOverflow",
  "scrollbarWidth",
  "boxShadow",
  "backdropFilter",
  "WebkitBackdropFilter",
  "backgroundImage",
  "transition",
  "transitionDelay",
  "willChange",
]);

function cleanNativeStyle(
  style: Readonly<Record<string, unknown>> | undefined,
): ViewStyle | undefined {
  if (style === undefined) {
    return undefined;
  }

  const cleaned: Record<string, unknown> = {};
  const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(style);

  for (const [key, value] of entries) {
    if (value === undefined || WEB_ONLY_STYLE_KEYS.has(key)) {
      continue;
    }
    if (key === "display" && value !== "flex" && value !== "none") {
      continue;
    }
    if (key === "position" && (value === "fixed" || value === "sticky")) {
      continue;
    }
    if (key === "overflow" && value === "auto") {
      continue;
    }
    if (key === "borderStyle" && value === "none") {
      continue;
    }
    if (key === "transform" && typeof value === "string") {
      continue;
    }
    cleaned[key] = value;
  }

  return cleaned;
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
    testID,
    style,
  } = props;

  const motionConfig = useContext(MotionConfigContext);
  const systemReducedMotion = useReducedMotion();

  const resolvedTier = tier ?? "standard";
  const resolvedSpring =
    spring ??
    motionConfig?.springs?.[resolvedTier] ??
    defaultMotionProfiles.fluid.springs[resolvedTier];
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

  const targetOpacity = opacity ?? 1;
  const targetScale = scale ?? 1;
  const targetScaleX = scaleX ?? 1;
  const targetScaleY = scaleY ?? 1;
  const targetRotate = rotate ?? 0;
  const targetTranslateX = translateX ?? 0;
  const targetTranslateY = translateY ?? 0;
  const effectiveDelayMs = delayMs !== undefined && delayMs > 0 ? delayMs : 0;

  const animatedValues = useMemo(
    () => ({
      opacity: new Animated.Value(1),
      scale: new Animated.Value(1),
      scaleX: new Animated.Value(1),
      scaleY: new Animated.Value(1),
      rotate: new Animated.Value(0),
      translateX: new Animated.Value(0),
      translateY: new Animated.Value(0),
    }),
    [],
  );
  const isMountedRef = useRef(false);
  const initialValuesRef = useRef(initial);

  useEffect(() => {
    const mountInitial = initialValuesRef.current;
    const isFirstMount = !isMountedRef.current;
    isMountedRef.current = true;

    if (timing.mode === "instant" || (isFirstMount && mountInitial === undefined)) {
      animatedValues.opacity.setValue(targetOpacity);
      animatedValues.scale.setValue(targetScale);
      animatedValues.scaleX.setValue(targetScaleX);
      animatedValues.scaleY.setValue(targetScaleY);
      animatedValues.rotate.setValue(targetRotate);
      animatedValues.translateX.setValue(targetTranslateX);
      animatedValues.translateY.setValue(targetTranslateY);
      return undefined;
    }

    if (isFirstMount && mountInitial !== undefined) {
      animatedValues.opacity.setValue(mountInitial.opacity ?? targetOpacity);
      animatedValues.scale.setValue(mountInitial.scale ?? targetScale);
      animatedValues.scaleX.setValue(targetScaleX);
      animatedValues.scaleY.setValue(targetScaleY);
      animatedValues.rotate.setValue(mountInitial.rotate ?? targetRotate);
      animatedValues.translateX.setValue(mountInitial.translateX ?? targetTranslateX);
      animatedValues.translateY.setValue(mountInitial.translateY ?? targetTranslateY);
    }
    const scaleFactor =
      resolvedDurationScale !== undefined && resolvedDurationScale > 0 ? resolvedDurationScale : 1;
    const scaledStiffness = resolvedSpring.stiffness / (scaleFactor * scaleFactor);
    const scaledDamping = resolvedSpring.damping / scaleFactor;

    const createAnimation = (
      animValue: typeof animatedValues.opacity,
      toValue: number,
    ): ReturnType<typeof Animated.timing> => {
      if (timing.mode === "spring") {
        return Animated.spring(animValue, {
          toValue,
          stiffness: scaledStiffness,
          damping: scaledDamping,
          mass: resolvedSpring.mass,
          useNativeDriver: true,
        });
      }
      return Animated.timing(animValue, {
        toValue,
        duration: timing.durationMs,
        useNativeDriver: true,
      });
    };

    const composite = Animated.parallel([
      createAnimation(animatedValues.opacity, targetOpacity),
      createAnimation(animatedValues.scale, targetScale),
      createAnimation(animatedValues.scaleX, targetScaleX),
      createAnimation(animatedValues.scaleY, targetScaleY),
      createAnimation(animatedValues.rotate, targetRotate),
      createAnimation(animatedValues.translateX, targetTranslateX),
      createAnimation(animatedValues.translateY, targetTranslateY),
    ]);

    if (effectiveDelayMs > 0) {
      const timerId = setTimeout(() => {
        composite.start();
      }, effectiveDelayMs);

      return () => {
        clearTimeout(timerId);
        composite.stop();
      };
    }

    composite.start();

    return () => {
      composite.stop();
    };
  }, [
    animatedValues,
    effectiveDelayMs,
    resolvedDurationScale,
    targetOpacity,
    targetRotate,
    targetScale,
    targetScaleX,
    targetScaleY,
    targetTranslateX,
    targetTranslateY,
    timing.mode,
    timing.durationMs,
    resolvedSpring.stiffness,
    resolvedSpring.damping,
    resolvedSpring.mass,
  ]);

  const cleanedStyle = useMemo(() => cleanNativeStyle(style), [style]);

  const rotateInterpolation = useMemo(
    () =>
      animatedValues.rotate.interpolate({
        inputRange: [-360, 360],
        outputRange: ["-360deg", "360deg"],
      }),
    [animatedValues],
  );

  const animatedStyle = useMemo<ViewStyle>(
    () => ({
      opacity: animatedValues.opacity,
      transform: [
        { translateX: animatedValues.translateX },
        { translateY: animatedValues.translateY },
        { rotate: rotateInterpolation },
        { scale: animatedValues.scale },
        { scaleX: animatedValues.scaleX },
        { scaleY: animatedValues.scaleY },
      ],
    }),
    [animatedValues, rotateInterpolation],
  );

  return (
    <Animated.View
      style={cleanedStyle !== undefined ? [cleanedStyle, animatedStyle] : animatedStyle}
      testID={testID}
    >
      {children}
    </Animated.View>
  );
}
