import { useContext, useMemo, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { VolouxContext, buildScopedCssVars } from "@voloux/ui/surface";

import { PortalLayerContext } from "../context/portal-layer-context.js";

import type { CSSProperties, ReactNode } from "react";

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
  const parentLayer = useContext(PortalLayerContext);
  const childLayer = Math.max(parentLayer, props.layer ?? 0);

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

  const layeredChildren = <PortalLayerContext value={childLayer}>{children}</PortalLayerContext>;

  if (disabled === true || !isClient || typeof document === "undefined") {
    return layeredChildren;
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

  // Every overlay positions itself with `position: fixed` and its own z-index in the root
  // stacking context, so a menu (dropdown layer) portaled from inside a dialog (modal layer) was
  // painted underneath it. A nested portal therefore wraps its content in a stacking context at
  // the enclosing overlay's layer: being later in the document, it paints above that overlay, and
  // its content keeps its own z-index relative to its siblings. `position: relative` does not
  // change the containing block of the fixed-position content.
  const wrapperStyle: CSSProperties | undefined =
    parentLayer > 0 ? { ...scopedStyle, position: "relative", zIndex: parentLayer } : scopedStyle;

  return createPortal(
    <div
      data-vx-portal="true"
      data-vx-preset={volouxCtx?.config.preset}
      data-vx-scheme={volouxCtx?.scheme}
      data-vx-scrollbar={volouxCtx?.config.layout.scrollbar}
      dir={dir}
      style={wrapperStyle}
    >
      {layeredChildren}
    </div>,
    target,
  );
}
