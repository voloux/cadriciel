import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Image, View } from "react-native";

import { NativeFlowContext } from "@voloux/ui/core";
import { useSurfaceVariables } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { MediaPrimitiveController } from "../controllers/media_primitive_controller.js";

import type { ReactElement } from "react";
import type { ImageStyle } from "react-native";

import type { NativeViewport } from "@voloux/ui/core";

import type { MediaPrimitiveProps } from "../types/media_primitive_props.js";

export function MediaPrimitive(props: MediaPrimitiveProps): ReactElement {
  const { src, alt, width, height, objectFit, decorative, testId, style, onLoad, onError } = props;

  const surfaceVariables = useSurfaceVariables();
  const { direction } = useContext(NativeFlowContext);
  const [naturalSize, setNaturalSize] = useState<NativeViewport | null>(null);
  const hasSource = MediaPrimitiveController.hasSource(src);

  const givenStyle: Readonly<Record<string, unknown>> = useMemo(() => {
    const base: Record<string, unknown> = {};
    if (width !== undefined) {
      base.width = width;
    }
    if (height !== undefined) {
      base.height = height;
    }
    if (style !== undefined) {
      const { viewStyle } = NativeStyleNormalizerController.normalizeViewStyle(
        style,
        direction,
        surfaceVariables,
      );
      return { ...base, ...viewStyle };
    }
    return base;
  }, [direction, width, height, style, surfaceVariables]);

  const needsNaturalSize = hasSource && MediaPrimitiveController.needsNaturalSize(givenStyle);
  const onErrorRef = useRef(onError);

  useLayoutEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    if (!needsNaturalSize) {
      return undefined;
    }
    let isCurrent = true;
    Image.getSize(
      src,
      (naturalWidth, naturalHeight) => {
        if (isCurrent) {
          setNaturalSize({ width: naturalWidth, height: naturalHeight });
        }
      },
      () => {
        if (isCurrent) {
          onErrorRef.current?.();
        }
      },
    );
    return (): void => {
      isCurrent = false;
    };
  }, [needsNaturalSize, src]);

  const nativeStyle: ImageStyle =
    needsNaturalSize && naturalSize !== null
      ? {
          ...givenStyle,
          ...MediaPrimitiveController.resolveNaturalSizeStyle(naturalSize, givenStyle),
        }
      : givenStyle;

  const isDecorative = decorative === true;

  if (!hasSource) {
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
      onLoad={(event) => {
        onLoad?.(MediaPrimitiveController.readNaturalSize(event.nativeEvent.source));
      }}
      resizeMode={MediaPrimitiveController.resolveNativeResizeMode(objectFit)}
      source={{ uri: src }}
      style={nativeStyle}
      testID={testId}
    />
  );
}
