import { useCallback, useMemo } from "react";
import { ScrollView } from "react-native";

import { useMvcController } from "@voloux/ui/core";
import { useSurfaceVariables } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { ScrollViewPrimitiveController } from "../controllers/scroll_view_primitive_controller.js";

import type { ReactElement } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent, ViewStyle } from "react-native";

import type { ScrollViewPrimitiveProps } from "../types/scroll_view_primitive_props.js";

export function ScrollViewPrimitive(props: ScrollViewPrimitiveProps): ReactElement {
  const {
    ref,
    horizontal,
    showScrollIndicator,
    scrollbar,
    style,
    contentStyle,
    id,
    ariaLabel,
    testId,
    onScroll,
    children,
  } = props;

  const [, controller] = useMvcController(() => new ScrollViewPrimitiveController());

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
      if (onScroll === undefined) {
        return;
      }
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      controller.recordScroll(
        {
          offsetX: contentOffset.x,
          offsetY: contentOffset.y,
          contentWidth: contentSize.width,
          contentHeight: contentSize.height,
          viewportWidth: layoutMeasurement.width,
          viewportHeight: layoutMeasurement.height,
        },
        onScroll,
      );
    },
    [controller, onScroll],
  );

  const surfaceVariables = useSurfaceVariables();
  const nativeStyle: ViewStyle | undefined = useMemo(
    () =>
      style !== undefined
        ? NativeStyleNormalizerController.normalizeViewStyle(style, "ltr", surfaceVariables)
            .viewStyle
        : undefined,
    [style, surfaceVariables],
  );

  const nativeContentStyle: ViewStyle | undefined = useMemo(
    () =>
      contentStyle !== undefined
        ? NativeStyleNormalizerController.normalizeViewStyle(contentStyle, "ltr", surfaceVariables)
            .viewStyle
        : undefined,
    [contentStyle, surfaceVariables],
  );

  const showIndicator = ScrollViewPrimitiveController.shouldShowNativeIndicator(
    scrollbar,
    showScrollIndicator,
  );

  return (
    <ScrollView
      accessibilityLabel={ariaLabel}
      contentContainerStyle={nativeContentStyle}
      horizontal={horizontal}
      keyboardShouldPersistTaps="handled"
      nativeID={id}
      nestedScrollEnabled
      onScroll={onScroll !== undefined ? handleScroll : undefined}
      ref={ref}
      scrollEventThrottle={16}
      showsHorizontalScrollIndicator={horizontal === true ? showIndicator : false}
      showsVerticalScrollIndicator={horizontal === true ? false : showIndicator}
      style={nativeStyle}
      testID={testId}
    >
      {children}
    </ScrollView>
  );
}
