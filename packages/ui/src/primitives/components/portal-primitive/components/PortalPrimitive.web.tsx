import { useContext, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import {
  ConcentricRadiusContext,
  ScopedCssVarsView,
  SurfaceBackdropContext,
  SurfaceContentController,
  VolouxContext,
} from "@voloux/ui/surface";

import { PortalLayerContext } from "../context/portal_layer_context.js";
import { PortalPrimitiveController } from "../controllers/portal_primitive_controller.js";

import type { CSSProperties, ReactNode } from "react";

import type { PortalPrimitiveProps } from "../types/portal_primitive_props.js";

export function PortalPrimitive(props: PortalPrimitiveProps): ReactNode {
  const { disabled, containerId, visible, useTopLayer, ssrInline, children } = props;
  const isClient = useSyncExternalStore(
    PortalPrimitiveController.subscribeNoop,
    PortalPrimitiveController.getClientSnapshot,
    PortalPrimitiveController.getServerSnapshot,
  );
  // A portal leaves the surface it is declared in, so it goes back to the page theme: a menu opened
  // from a solid toolbar must not inherit that toolbar's on-solid colors or its corner radius.
  const volouxCtx = SurfaceContentController.resolvePageContext(useContext(VolouxContext));
  const parentLayer = useContext(PortalLayerContext);
  const childLayer = PortalPrimitiveController.computeChildLayer(parentLayer, props.layer);
  const portalRootRef = useRef<HTMLDivElement | null>(null);

  const supportsPopoverApi =
    isClient && typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype;
  const shouldUseTopLayer =
    supportsPopoverApi && useTopLayer !== false && volouxCtx?.config.layout.topLayer !== false;

  useLayoutEffect(() => {
    if (!shouldUseTopLayer || visible === false || disabled === true) {
      return undefined;
    }
    const node = portalRootRef.current;
    if (node === null) {
      return undefined;
    }
    const showPopoverFn: unknown = Reflect.get(node, "showPopover");
    const hidePopoverFn: unknown = Reflect.get(node, "hidePopover");
    if (typeof showPopoverFn === "function") {
      try {
        Reflect.apply(showPopoverFn, node, []);
      } catch {
        // Ignore InvalidStateError (already open or detached) and fall back to fixed z-index.
      }
    }
    return (): void => {
      if (typeof hidePopoverFn === "function") {
        try {
          Reflect.apply(hidePopoverFn, node, []);
        } catch {
          // Ignore if already hidden or disconnected.
        }
      }
    };
  }, [disabled, shouldUseTopLayer, visible]);

  const scopedStyle = useMemo(
    () =>
      volouxCtx !== null
        ? ScopedCssVarsView.render(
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

  if (disabled === true) {
    return layeredChildren;
  }

  if (!isClient || typeof document === "undefined") {
    return ssrInline === false ? null : layeredChildren;
  }

  const target =
    containerId !== undefined
      ? // oxlint-disable-next-line unicorn/prefer-query-selector -- containerId may contain characters like ":" from React useId() that are invalid in CSS selectors.
        (document.getElementById(containerId) ?? document.body)
      : document.body;

  const dir = PortalPrimitiveController.resolveDirection(volouxCtx?.config.layout.direction);

  // Every overlay positions itself with `position: fixed` and its own z-index in the root
  // stacking context, so a menu (dropdown layer) portaled from inside a dialog (modal layer) was
  // painted underneath it. A nested portal therefore wraps its content in a stacking context at
  // the enclosing overlay's layer: being later in the document, it paints above that overlay, and
  // its content keeps its own z-index relative to its siblings. `position: relative` does not
  // change the containing block of the fixed-position content.
  const layerStyle = PortalPrimitiveController.resolveLayerOverlayStyle(parentLayer);
  const wrapperStyle: CSSProperties | undefined =
    layerStyle !== undefined ? { ...scopedStyle, ...layerStyle } : scopedStyle;

  return createPortal(
    <div
      data-vx-density={volouxCtx?.config.geometry.density}
      data-vx-portal="true"
      data-vx-preset={volouxCtx?.config.preset}
      data-vx-scheme={volouxCtx?.scheme}
      data-vx-scrollbar={volouxCtx?.config.layout.scrollbar}
      data-vx-top-layer={shouldUseTopLayer ? "true" : undefined}
      dir={dir}
      popover={shouldUseTopLayer ? "manual" : undefined}
      ref={portalRootRef}
      style={wrapperStyle}
    >
      <VolouxContext value={volouxCtx}>
        <ConcentricRadiusContext value={null}>
          <SurfaceBackdropContext value={null}>{layeredChildren}</SurfaceBackdropContext>
        </ConcentricRadiusContext>
      </VolouxContext>
    </div>,
    target,
  );
}
