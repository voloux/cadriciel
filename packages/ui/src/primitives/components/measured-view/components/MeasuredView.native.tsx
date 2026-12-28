import { useCallback, useContext, useLayoutEffect, useMemo, useRef } from "react";
import { View } from "react-native";

import { NativeFlowContext, useMvcController } from "@voloux/ui/core";
import { ContentLayout, useSurfaceVariables } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { MeasuredViewController } from "../controllers/measured_view_controller.js";

import type { ReactElement } from "react";
import type { LayoutChangeEvent, ViewStyle } from "react-native";

import type { BoundingRect } from "@voloux/ui/core";

import type { MeasuredViewProps } from "../types/measured_view_props.js";

export function MeasuredView(props: MeasuredViewProps): ReactElement {
  const { ref, style, id, testId, measureKey, onMeasure, children } = props;
  const nodeRef = useRef<unknown>(null);
  const layoutRef = useRef<BoundingRect | null>(null);
  const measuredKeyRef = useRef(measureKey);
  const flow = useContext(NativeFlowContext);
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

  const measure = useCallback(
    (isRequested: boolean): void => {
      const layout = layoutRef.current;
      if (layout === null || onMeasure === undefined) {
        return;
      }
      const node = nodeRef.current;
      if (!MeasuredViewController.isWindowMeasurable(node)) {
        controller.recordMeasurement(layout, onMeasure, isRequested);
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
        controller.recordMeasurement(resolved, onMeasure, isRequested);
      });
    },
    [controller, onMeasure],
  );

  const handleLayout = useCallback(
    (event: LayoutChangeEvent): void => {
      const { x, y, width, height } = event.nativeEvent.layout;
      layoutRef.current = { x, y, width, height };
      measure(false);
    },
    [measure],
  );

  // React Native does not tell when scrolling moves a view, so a popup asks for its anchor's place.
  useLayoutEffect(() => {
    if (measuredKeyRef.current !== measureKey) {
      measuredKeyRef.current = measureKey;
      measure(true);
    }
  }, [measure, measureKey]);

  const surfaceVariables = useSurfaceVariables();
  const nativeStyle: ViewStyle | undefined = useMemo(
    () => NativeStyleNormalizerController.normalizeFrameStyle(style, surfaceVariables, flow),
    [style, surfaceVariables, flow],
  );

  return (
    <View
      // Android flattens layout-only views, which makes them unmeasurable.
      collapsable={false}
      nativeID={id}
      onLayout={onMeasure !== undefined ? handleLayout : undefined}
      ref={assignRef}
      style={flow.axis === "row" ? [{ flexShrink: 1 }, nativeStyle] : nativeStyle}
      testID={testId}
    >
      <ContentLayout style={style}>{children}</ContentLayout>
    </View>
  );
}
