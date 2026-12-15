import { useCallback, useMemo } from "react";
import { ScrollView } from "react-native";

import { normalizeNativeViewStyle } from "../utils/normalize-native-view-style.js";

import type { ReactElement } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent, ViewStyle } from "react-native";

import type { ScrollViewPrimitiveProps } from "../types/scroll-view-primitive-props.js";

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

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
      if (onScroll === undefined) {
        return;
      }
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      onScroll({
        offsetX: contentOffset.x,
        offsetY: contentOffset.y,
        contentWidth: contentSize.width,
        contentHeight: contentSize.height,
        viewportWidth: layoutMeasurement.width,
        viewportHeight: layoutMeasurement.height,
      });
    },
    [onScroll],
  );

  const nativeStyle: ViewStyle | undefined = useMemo(
    () => (style !== undefined ? normalizeNativeViewStyle(style).viewStyle : undefined),
    [style],
  );

  const nativeContentStyle: ViewStyle | undefined = useMemo(
    () =>
      contentStyle !== undefined ? normalizeNativeViewStyle(contentStyle).viewStyle : undefined,
    [contentStyle],
  );

  const showIndicator = scrollbar === "hidden" ? false : (showScrollIndicator ?? true);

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
