import { useCallback, useSyncExternalStore } from "react";

import { PortalPrimitiveController } from "../controllers/portal_primitive_controller.js";
import { PortalPrimitive as WebPortalPrimitive } from "./PortalPrimitive.web.js";

import type { ReactNode } from "react";

import type { PortalPrimitiveProps } from "../types/portal_primitive_props.js";

export function PortalPrimitive(props: PortalPrimitiveProps): ReactNode {
  const { containerId } = props;
  // In Electron file:// or app:// frames under strict CSP, render inline if document.body is not
  // yet attached rather than throwing inside createPortal. Use useSyncExternalStore so SSR and
  // initial hydration always agree without reading document during render.
  const getMountTargetSnapshot = useCallback((): boolean => {
    if (typeof document === "undefined") {
      return false;
    }
    const rawBody: unknown = Reflect.get(document, "body");
    return containerId !== undefined || rawBody !== null;
  }, [containerId]);

  const hasMountTarget = useSyncExternalStore(
    PortalPrimitiveController.subscribeNoop,
    getMountTargetSnapshot,
    PortalPrimitiveController.getServerSnapshot,
  );

  return <WebPortalPrimitive {...props} disabled={props.disabled === true || !hasMountTarget} />;
}
