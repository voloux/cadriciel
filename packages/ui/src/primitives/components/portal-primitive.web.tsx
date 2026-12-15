import { useContext, useMemo, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { VolouxContext, buildScopedCssVars } from "@voloux/ui/surface";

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
  const volouxCtx = useContext(VolouxContext);

  const scopedStyle = useMemo(
    () =>
      volouxCtx !== null
        ? buildScopedCssVars(
            volouxCtx.tokens,
            volouxCtx.activeTokens,
            volouxCtx.scheme,
            volouxCtx.reducedTransparency,
          )
        : undefined,
    [volouxCtx],
  );

  if (visible === false) {
    return null;
  }

  if (disabled === true || !isClient || typeof document === "undefined") {
    return children ?? null;
  }

  const target =
    containerId !== undefined
      ? // oxlint-disable-next-line unicorn/prefer-query-selector -- containerId may contain characters like ":" from React useId() that are invalid in CSS selectors.
        (document.getElementById(containerId) ?? document.body)
      : document.body;

  const dir =
    volouxCtx !== null && volouxCtx.config.layout.direction !== "auto"
      ? volouxCtx.config.layout.direction
      : undefined;

  return createPortal(
    <div
      data-vx-portal="true"
      data-vx-preset={volouxCtx?.config.preset}
      data-vx-scheme={volouxCtx?.scheme}
      data-vx-scrollbar={volouxCtx?.config.layout.scrollbar}
      dir={dir}
      style={scopedStyle}
    >
      {children}
    </div>,
    target,
  );
}
