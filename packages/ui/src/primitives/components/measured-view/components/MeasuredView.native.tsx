import { useCallback, useMemo, useRef } from "react";
import { View } from "react-native";

import { useMvcController } from "@voloux/ui/core";
import { useSurfaceVariables } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { MeasuredViewController } from "../controllers/measured_view_controller.js";

import type { ReactElement } from "react";
import type { LayoutChangeEvent, ViewStyle } from "react-native";

import type { MeasuredViewProps } from "../types/measured_view_props.js";

export function MeasuredView(props: MeasuredViewProps): ReactElement {
  const { ref, style, id, testId, onMeasure, children } = props;
  const nodeRef = useRef<unknown>(null);
  const [, controller] = useMvcController(() => new MeasuredViewController());

  const assignRef = useCallback(
    (node: unknown): void => {
      nodeRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  const handleLayout = useCallback(
    (event: LayoutChangeEvent): void => {
      if (onMeasure === undefined) {
        return;
      }
      const { layout } = event.nativeEvent;
      const node = nodeRef.current;
      if (!MeasuredViewController.isWindowMeasurable(node)) {
        controller.recordMeasurement(
          { x: layout.x, y: layout.y, width: layout.width, height: layout.height },
          onMeasure,
        );
        return;
      }
      // onLayout reports a position relative to the parent view, while the web implementation
      // (getBoundingClientRect) reports one relative to the viewport. Overlays anchored to this
      // rect are positioned in window coordinates, so measure against the window here as well.
      node.measureInWindow((windowX, windowY, width, height) => {
        const resolved = MeasuredViewController.resolveNativeRect(
          layout,
          windowX,
          windowY,
          width,
          height,
        );
        controller.recordMeasurement(resolved, onMeasure);
      });
    },
    [controller, onMeasure],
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

  return (
    <View
      // Android flattens layout-only views, which makes them unmeasurable.
      collapsable={false}
      nativeID={id}
      onLayout={onMeasure !== undefined ? handleLayout : undefined}
      ref={assignRef}
      style={nativeStyle}
      testID={testId}
    >
      {children}
    </View>
  );
}
