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

  if (!isLifted) {
    return props.children;
  }
  return (
    // A `span` is allowed inside of a paragraph as well.
    <span data-vx-anchor-layer="true" popover="manual" ref={layerRef} style={anchorLayerStyle}>
      {props.children}
    </span>
  );
}
