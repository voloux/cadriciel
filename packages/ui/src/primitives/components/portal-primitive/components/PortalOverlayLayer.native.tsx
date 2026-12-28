import { useCallback, useContext, useRef, useState } from "react";
import { View, useWindowDimensions } from "react-native";

import { VolouxContext } from "@voloux/ui/surface";

import { MeasuredViewController } from "../../measured-view/controllers/measured_view_controller.js";

import type { ReactElement } from "react";

import type { PortalPrimitiveProps } from "../types/portal_primitive_props.js";

/** As large as the window and right above it. Touches beside its content reach the app. */
export function PortalOverlayLayer({ layer = 1, children }: PortalPrimitiveProps): ReactElement {
  const { width, height } = useWindowDimensions();
  const direction = useContext(VolouxContext)?.direction;
  const nodeRef = useRef<unknown>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  // The provider can sit anywhere in the window, for example below a header of the app.
  const handleLayout = useCallback((): void => {
    const node = nodeRef.current;
    if (MeasuredViewController.isWindowMeasurable(node)) {
      node.measureInWindow((x, y) => {
        if (Number.isFinite(x) && Number.isFinite(y) && (x !== 0 || y !== 0)) {
          setOffset((previous) => ({ x: previous.x - x, y: previous.y - y }));
        }
      });
    }
  }, []);

  return (
    <View
      collapsable={false}
      onLayout={handleLayout}
      pointerEvents="box-none"
      ref={nodeRef}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width,
        height,
        direction,
        // Android orders views by their elevation first.
        zIndex: layer,
        elevation: layer,
        transform: [{ translateX: offset.x }, { translateY: offset.y }],
      }}
    >
      {children}
    </View>
  );
}
