import { useContext, useLayoutEffect, useRef, useSyncExternalStore } from "react";

import { VolouxContext } from "@voloux/ui/surface";

import { PortalPrimitiveController } from "../../portal-primitive/controllers/portal_primitive_controller.js";
import { anchorLayerStyle } from "../constants/anchor_layer_style.js";
import { AnchorLayerPrimitiveController } from "../controllers/anchor_layer_primitive_controller.js";

import type { ReactNode } from "react";

import type { AnchorLayerPrimitiveProps } from "../types/anchor_layer_primitive_props.js";

export function AnchorLayerPrimitive(props: AnchorLayerPrimitiveProps): ReactNode {
  const volouxCtx = useContext(VolouxContext);
  const layerRef = useRef<HTMLSpanElement | null>(null);
  const isClient = useSyncExternalStore(
    PortalPrimitiveController.subscribeNoop,
    PortalPrimitiveController.getClientSnapshot,
    PortalPrimitiveController.getServerSnapshot,
  );
  const isLifted =
    isClient &&
    AnchorLayerPrimitiveController.isSupported() &&
    volouxCtx?.config.layout.topLayer !== false;

  useLayoutEffect(() => {
    const layer = layerRef.current;
    return isLifted && layer !== null ? AnchorLayerPrimitiveController.attach(layer) : undefined;
  }, [isLifted]);

  return (
    // A `span` is allowed inside of a paragraph as well. The mark tells the containers around the
    // control that an event comes from its panel.
    <span
      data-vx-anchor-layer="true"
      popover={isLifted ? "manual" : undefined}
      ref={layerRef}
      style={isLifted ? anchorLayerStyle : { display: "contents" }}
    >
      {props.children}
    </span>
  );
}
