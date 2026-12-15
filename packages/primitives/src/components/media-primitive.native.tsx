import { useMemo } from "react";
import { Image, View } from "react-native";

import { normalizeNativeViewStyle } from "../utils/normalize-native-view-style.js";

import type { ReactElement } from "react";
import type { ImageStyle } from "react-native";

import type { MediaPrimitiveProps } from "../types/media-primitive-props.js";

function resolveResizeMode(
  objectFit: MediaPrimitiveProps["objectFit"],
): "cover" | "contain" | "stretch" | "center" {
  if (objectFit === "contain" || objectFit === "scale-down") {
    return "contain";
  }
  if (objectFit === "fill") {
    return "stretch";
  }
  if (objectFit === "none") {
    return "center";
  }
  return "cover";
}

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
      return { ...base, ...normalizeNativeViewStyle(style).viewStyle };
    }
    return base;
  }, [width, height, style]);

  const isDecorative = decorative === true;

  if (src.trim().length === 0) {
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
      resizeMode={resolveResizeMode(objectFit)}
      source={{ uri: src }}
      style={nativeStyle}
      testID={testId}
    />
  );
}
