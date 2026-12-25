import { useContext, useState } from "react";
import { View } from "react-native";

import { VolouxContext } from "@voloux/ui/surface";

import { MeasuredView } from "../../measured-view/components/MeasuredView.native.js";
import { PortalPrimitive } from "../../portal-primitive/components/PortalPrimitive.native.js";

import type { ReactNode } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { AnchorLayerPrimitiveProps } from "../types/anchor_layer_primitive_props.js";

export function AnchorLayerPrimitive(props: AnchorLayerPrimitiveProps): ReactNode {
  const { sheet, passive, onRequestClose, children } = props;
  const [anchorRect, setAnchorRect] = useState<BoundingRect | null>(null);
  // `left` would be counted from the right on devices that read from right to left.
  const leftSide = useContext(VolouxContext)?.direction === "rtl" ? "end" : "start";

  if (sheet === true) {
    return <PortalPrimitive onRequestClose={onRequestClose}>{children}</PortalPrimitive>;
  }
  if (passive === true) {
    return children;
  }
  return (
    <>
      <MeasuredView
        onMeasure={setAnchorRect}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
      />
      {anchorRect !== null ? (
        <PortalPrimitive onRequestClose={onRequestClose}>
          <View
            pointerEvents="box-none"
            style={{
              position: "absolute",
              [leftSide]: anchorRect.x,
              top: anchorRect.y,
              width: anchorRect.width,
              height: anchorRect.height,
            }}
          >
            {children}
          </View>
        </PortalPrimitive>
      ) : null}
    </>
  );
}
