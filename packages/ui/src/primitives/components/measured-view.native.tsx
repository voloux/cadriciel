import { useCallback, useMemo, useRef } from "react";
import { View } from "react-native";

import { normalizeNativeViewStyle } from "../utils/normalize-native-view-style.js";

import type { ReactElement } from "react";
import type { LayoutChangeEvent, ViewStyle } from "react-native";

import type { MeasuredViewProps } from "../types/measured-view-props.js";

interface WindowMeasurable {
  readonly measureInWindow: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
}

function isWindowMeasurable(node: unknown): node is WindowMeasurable {
  return (
    typeof node === "object" &&
    node !== null &&
    "measureInWindow" in node &&
    typeof node.measureInWindow === "function"
  );
}

export function MeasuredView(props: MeasuredViewProps): ReactElement {
  const { ref, style, id, testId, onMeasure, children } = props;
  const nodeRef = useRef<unknown>(null);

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
      if (!isWindowMeasurable(node)) {
        onMeasure({ x: layout.x, y: layout.y, width: layout.width, height: layout.height });
        return;
      }
      // onLayout reports a position relative to the parent view, while the web implementation
      // (getBoundingClientRect) reports one relative to the viewport. Overlays anchored to this
      // rect are positioned in window coordinates, so measure against the window here as well.
      node.measureInWindow((windowX, windowY, width, height) => {
        const isAttached = Number.isFinite(windowX) && Number.isFinite(windowY);
        onMeasure({
          x: isAttached ? windowX : layout.x,
          y: isAttached ? windowY : layout.y,
          width: Number.isFinite(width) ? width : layout.width,
          height: Number.isFinite(height) ? height : layout.height,
        });
      });
    },
    [onMeasure],
  );

  const nativeStyle: ViewStyle | undefined = useMemo(
    () => (style !== undefined ? normalizeNativeViewStyle(style).viewStyle : undefined),
    [style],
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
