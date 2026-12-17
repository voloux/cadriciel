import { useMemo } from "react";
import { Image, View } from "react-native";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { MediaPrimitiveController } from "../controllers/media_primitive_controller.js";

import type { ReactElement } from "react";
import type { ImageStyle } from "react-native";

import type { MediaPrimitiveProps } from "../types/media_primitive_props.js";

export function MediaPrimitive(props: MediaPrimitiveProps): ReactElement {
  const { src, alt, width, height, objectFit, decorative, testId, style, onLoad, onError } = props;

  const nativeStyle: ImageStyle = useMemo(() => {
    const base: Record<string, unknown> = {};
    if (width !== undefined) {
      base.width = width;
    }
    if (height !== undefined) {
      base.height = height;
    }
    if (style !== undefined) {
      return { ...base, ...NativeStyleNormalizerController.normalizeViewStyle(style).viewStyle };
    }
    return base;
  }, [width, height, style]);

  const isDecorative = decorative === true;

  if (!MediaPrimitiveController.hasSource(src)) {
    return (
      <View
        accessibilityElementsHidden={isDecorative}
        accessibilityLabel={isDecorative ? undefined : alt}
        accessibilityRole={isDecorative ? undefined : "image"}
        importantForAccessibility={isDecorative ? "no-hide-descendants" : "yes"}
        style={nativeStyle}
        testID={testId}
      />
    );
  }

  return (
    <Image
      accessibilityElementsHidden={isDecorative}
      accessibilityLabel={isDecorative ? undefined : alt}
      accessibilityRole={isDecorative ? undefined : "image"}
      importantForAccessibility={isDecorative ? "no-hide-descendants" : "yes"}
      onError={onError}
      onLoad={onLoad}
      resizeMode={MediaPrimitiveController.resolveNativeResizeMode(objectFit)}
      source={{ uri: src }}
      style={nativeStyle}
      testID={testId}
    />
  );
}
