import { useContext, useId, useLayoutEffect } from "react";

import { NativeOverlayContext } from "@voloux/ui/core";
import { VolouxI18nContext } from "@voloux/ui/i18n";
import { MotionConfigContext } from "@voloux/ui/motion";
import { SurfaceContentController, VolouxContext } from "@voloux/ui/surface";

import { ClipboardAdapterContext } from "../../../context/clipboard_adapter_context.js";
import { IconAdapterContext } from "../../icon/context/icon_adapter_context.js";
import { IconDefaultsContext } from "../../icon/context/icon_defaults_context.js";
import { VectorRendererAdapterContext } from "../../vector-canvas/context/vector_renderer_adapter_context.js";
import { PortalContexts } from "./PortalContexts.native.js";
import { PortalOverlayLayer } from "./PortalOverlayLayer.native.js";

import type { ReactElement } from "react";

import type { PortalPrimitiveProps } from "../types/portal_primitive_props.js";

/** Lets the root provider draw the content above the app, so that the app stays usable below. */
export function PortalOverlay({ layer, children }: PortalPrimitiveProps): ReactElement | null {
  const id = useId();
  const overlays = useContext(NativeOverlayContext);
  const pageContext = SurfaceContentController.resolvePageContext(useContext(VolouxContext));
  const motion = useContext(MotionConfigContext);
  const i18n = useContext(VolouxI18nContext);
  const clipboard = useContext(ClipboardAdapterContext);
  const vectorAdapter = useContext(VectorRendererAdapterContext);
  const iconAdapter = useContext(IconAdapterContext);
  const iconDefaults = useContext(IconDefaultsContext);

  // Apps can provide all of these inside of the root provider, which draws the content.
  const content = (
    <MotionConfigContext value={motion}>
      <VolouxI18nContext value={i18n}>
        <ClipboardAdapterContext value={clipboard}>
          <VectorRendererAdapterContext value={vectorAdapter}>
            <IconAdapterContext value={iconAdapter}>
              <IconDefaultsContext value={iconDefaults}>
                <PortalContexts context={pageContext}>
                  <PortalOverlayLayer layer={layer}>{children}</PortalOverlayLayer>
                </PortalContexts>
              </IconDefaultsContext>
            </IconAdapterContext>
          </VectorRendererAdapterContext>
        </ClipboardAdapterContext>
      </VolouxI18nContext>
    </MotionConfigContext>
  );

  useLayoutEffect(() => {
    overlays?.show(id, () => content);
  });

  useLayoutEffect(
    () => (): void => {
      overlays?.hide(id);
    },
    [overlays, id],
  );

  return overlays === null ? content : null;
}
