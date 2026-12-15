import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import type { ReactNode } from "react";

import type { PortalPrimitiveProps } from "../types/portal-primitive-props.js";

function subscribeNoop(): () => void {
  return () => {};
}

function getClientSnapshot(): boolean {
  return true;
}

function getServerSnapshot(): boolean {
  return false;
}

export function PortalPrimitive(props: PortalPrimitiveProps): ReactNode {
  const { disabled, containerId, visible, children } = props;
  const isClient = useSyncExternalStore(subscribeNoop, getClientSnapshot, getServerSnapshot);

  if (visible === false) {
    return null;
  }

  if (disabled === true || !isClient || typeof document === "undefined") {
    return children ?? null;
  }

  const target =
    containerId !== undefined
      ? (document.querySelector(`#${containerId}`) ?? document.body)
      : document.body;

  return createPortal(children, target);
}
