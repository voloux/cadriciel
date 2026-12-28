import { PortalOverlay } from "./PortalOverlay.native.js";
import { PortalWindow } from "./PortalWindow.native.js";

import type { ReactNode } from "react";

import type { PortalPrimitiveProps } from "../types/portal_primitive_props.js";

export function PortalPrimitive(props: PortalPrimitiveProps): ReactNode {
  const { disabled = false, passThrough = false, visible = true, children } = props;
  if (!visible) {
    return null;
  }
  if (disabled) {
    return children ?? null;
  }
  return passThrough ? <PortalOverlay {...props} /> : <PortalWindow {...props} />;
}
