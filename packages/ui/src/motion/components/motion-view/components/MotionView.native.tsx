import { useContext, useEffect, useMemo, useRef } from "react";
import { Animated, Text } from "react-native";

import {
  InheritedTextStyleContext,
  NativeFlowContext,
  NativeFlowResolver,
  NativeTextStyleResolver,
  NativeTextWrapper,
  useMvcController,
} from "@voloux/ui/core";

import { MotionConfigContext } from "../../../context/motion_config_context.js";
import { useReducedMotion } from "../../../hooks/use-reduced-motion/index.native.js";
import { MotionViewController } from "../controllers/motion_view_controller.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { MotionViewProps } from "../types/motion_view_props.js";
import type { MotionViewState } from "../types/motion_view_state.js";

export function MotionView(props: MotionViewProps): ReactElement {
  const {
    children,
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
  const systemReducedMotion = useReducedMotion({ systemOnly: true });

  const [state] = useMvcController<MotionViewState, MotionViewController>(
    () =>
      new MotionViewController({
        props,
        motionConfig,
        systemReducedMotion,
        allowCssInitial: false,
      }),
    (controller) => {
      controller.sync({ props, motionConfig, systemReducedMotion, allowCssInitial: false });
    },
  );

  const { timing, resolvedSpring, resolvedDurationScale } = state;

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

    const scaledSpring = MotionViewController.computeScaledSpring(
      resolvedSpring,
      resolvedDurationScale,
    );

    const createAnimation = (
      animValue: typeof animatedValues.opacity,
      toValue: number,
    ): ReturnType<typeof Animated.timing> => {
      if (timing.mode === "spring") {
        return Animated.spring(animValue, {
          toValue,
          stiffness: scaledSpring.stiffness,
          damping: scaledSpring.damping,
          mass: scaledSpring.mass,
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
    resolvedSpring,
    targetOpacity,
    targetRotate,
    targetScale,
    targetScaleX,
    targetScaleY,
    targetTranslateX,
    targetTranslateY,
    timing.durationMs,
    timing.mode,
  ]);

  const flow = useContext(NativeFlowContext);
  const cleanedStyle = useMemo<ViewStyle | undefined>(
    () => MotionViewController.cleanNativeStyle(style, flow),
    [style, flow],
  );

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

  const parentTextStyle = useContext(InheritedTextStyleContext);
  const textStyle = useMemo(
    () =>
      style === undefined
        ? parentTextStyle
        : NativeTextStyleResolver.inherit(
            parentTextStyle,
            NativeTextStyleResolver.extract(style, flow.direction),
          ),
    [flow.direction, parentTextStyle, style],
  );

  return (
    <Animated.View
      style={cleanedStyle !== undefined ? [cleanedStyle, animatedStyle] : animatedStyle}
      testID={testID}
    >
      <InheritedTextStyleContext value={textStyle}>
        <NativeFlowContext value={NativeFlowResolver.resolve(style, flow)}>
          {NativeTextWrapper.wrap(children, (text, key) => (
            <Text key={key} style={NativeTextStyleResolver.resolve(textStyle)}>
              {text}
            </Text>
          ))}
        </NativeFlowContext>
      </InheritedTextStyleContext>
    </Animated.View>
  );
}
