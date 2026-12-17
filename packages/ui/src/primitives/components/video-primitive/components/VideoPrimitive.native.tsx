import { useMemo } from "react";
import { View } from "react-native";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { MediaPrimitive } from "../../media-primitive/components/MediaPrimitive.native.js";
import { VideoPrimitiveController } from "../controllers/video_primitive_controller.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { VideoPrimitiveProps } from "../types/video_primitive_props.js";

export function VideoPrimitive(props: VideoPrimitiveProps): ReactElement {
  const { poster, ariaLabel, testId, style } = props;

  const nativeStyle: ViewStyle | undefined = useMemo(
    () =>
      style !== undefined
        ? NativeStyleNormalizerController.normalizeViewStyle(style).viewStyle
        : undefined,
    [style],
  );

  if (VideoPrimitiveController.hasPoster(poster) && poster !== undefined) {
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
