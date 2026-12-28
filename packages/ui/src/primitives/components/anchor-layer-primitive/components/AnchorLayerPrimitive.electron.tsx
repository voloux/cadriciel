import { AnchorLayerPrimitive as WebAnchorLayerPrimitive } from "./AnchorLayerPrimitive.web.js";

import type { ReactNode } from "react";

import type { AnchorLayerPrimitiveProps } from "../types/anchor_layer_primitive_props.js";

export function AnchorLayerPrimitive(props: AnchorLayerPrimitiveProps): ReactNode {
  return <WebAnchorLayerPrimitive {...props} />;
}
