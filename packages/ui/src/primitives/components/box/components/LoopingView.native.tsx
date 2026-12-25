import { useCallback, useEffect, useMemo, useState } from "react";
import { Animated, Easing } from "react-native";

import type { ReactElement } from "react";
import type { LayoutChangeEvent, ViewProps, ViewStyle } from "react-native";

import type { NativeLoop } from "@voloux/ui/core";

/** A `View` with an endless animation, such as the rotation of a spinner. */
export function LoopingView(
  props: ViewProps & { readonly loop: NativeLoop; readonly style: ViewStyle | undefined },
): ReactElement {
  const { children, loop, style, ...viewProps } = props;
  const { delayMs, durationMs, isLinear, times } = loop;
  const progress = useMemo(() => new Animated.Value(0), []);
  const [width, setWidth] = useState(0);
  const handleLayout = useCallback((event: LayoutChangeEvent): void => {
    setWidth(event.nativeEvent.layout.width);
  }, []);

  useEffect(() => {
    const easing = isLinear ? Easing.linear : Easing.inOut(Easing.ease);
    const steps = times
      .slice(1)
      .map((time, index) =>
        Animated.timing(progress, {
          toValue: time,
          duration: (time - (times[index] ?? 0)) * durationMs,
          easing,
          useNativeDriver: true,
        }),
      );
    // A single step runs without JavaScript, so a busy app does not stop a spinner.
    const [onlyStep, secondStep] = steps;
    const round =
      onlyStep !== undefined && secondStep === undefined ? onlyStep : Animated.sequence(steps);
    const animation = Animated.loop(round);
    progress.setValue(0);
    const timerId = setTimeout(() => {
      animation.start();
    }, delayMs);
    return () => {
      clearTimeout(timerId);
      animation.stop();
    };
  }, [delayMs, durationMs, isLinear, progress, times]);

  const animatedStyle = useMemo<ViewStyle>(() => {
    const { opacity, rotate, scale, scaleX, shiftX, translateY } = loop;
    const read = (outputRange: readonly number[] | readonly string[]): unknown =>
      progress.interpolate({ inputRange: times, outputRange });
    const movement = [
      ...(shiftX === undefined ? [] : [{ translateX: read(shiftX.map((shift) => shift * width)) }]),
      ...(translateY === undefined ? [] : [{ translateY: read(translateY) }]),
      ...(rotate === undefined ? [] : [{ rotate: read(rotate) }]),
      ...(scale === undefined ? [] : [{ scale: read(scale) }]),
      ...(scaleX === undefined ? [] : [{ scaleX: read(scaleX) }]),
    ];
    const ownTransform: readonly unknown[] = Array.isArray(style?.transform) ? style.transform : [];
    return {
      ...(opacity === undefined ? {} : { opacity: read(opacity) }),
      transform: [...movement, ...ownTransform],
    };
  }, [loop, progress, style, times, width]);

  return (
    <Animated.View
      {...viewProps}
      onLayout={loop.shiftX === undefined ? undefined : handleLayout}
      style={[style, animatedStyle]}
    >
      {children}
    </Animated.View>
  );
}
