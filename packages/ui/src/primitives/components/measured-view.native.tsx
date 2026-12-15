import { useCallback, useMemo } from "react";
import { View } from "react-native";

import { normalizeNativeViewStyle } from "../utils/normalize-native-view-style.js";

import type { ReactElement } from "react";
import type { LayoutChangeEvent, ViewStyle } from "react-native";

import type { MeasuredViewProps } from "../types/measured-view-props.js";

export function MeasuredView(props: MeasuredViewProps): ReactElement {
  const { ref, style, id, testId, onMeasure, children } = props;

  const handleLayout = useCallback(
    (event: LayoutChangeEvent): void => {
      if (onMeasure === undefined) {
        return;
      }
      const { x, y, width, height } = event.nativeEvent.layout;
      onMeasure({ x, y, width, height });
    },
    [onMeasure],
  );

  const nativeStyle: ViewStyle | undefined = useMemo(
    () => (style !== undefined ? normalizeNativeViewStyle(style).viewStyle : undefined),
    [style],
  );

  return (
    <View
      nativeID={id}
      onLayout={onMeasure !== undefined ? handleLayout : undefined}
      ref={ref}
      style={nativeStyle}
      testID={testId}
    >
      {children}
    </View>
  );
}
