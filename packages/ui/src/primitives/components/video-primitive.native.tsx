import { useMemo } from "react";
import { View } from "react-native";

import { normalizeNativeViewStyle } from "../utils/normalize-native-view-style.js";
import { MediaPrimitive } from "./media-primitive.native.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { VideoPrimitiveProps } from "../types/video-primitive-props.js";

export function VideoPrimitive(props: VideoPrimitiveProps): ReactElement {
  const { poster, ariaLabel, testId, style } = props;

  const nativeStyle: ViewStyle | undefined = useMemo(
    () => (style !== undefined ? normalizeNativeViewStyle(style).viewStyle : undefined),
    [style],
  );

  if (poster !== undefined && poster.length > 0) {
    return (
      <MediaPrimitive
        alt={ariaLabel ?? ""}
        decorative={ariaLabel === undefined}
        objectFit="cover"
        src={poster}
        style={style}
        testId={testId}
      />
    );
  }

  return (
    <View
      accessibilityLabel={ariaLabel}
      accessibilityRole={ariaLabel !== undefined ? "image" : undefined}
      style={nativeStyle}
      testID={testId}
    />
  );
}
