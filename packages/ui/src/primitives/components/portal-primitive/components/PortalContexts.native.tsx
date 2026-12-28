import { useMemo } from "react";

import {
  InheritedTextStyleContext,
  NativeFlowContext,
  NativeFlowResolver,
  SCREEN_FLOW,
} from "@voloux/ui/core";
import {
  ConcentricRadiusContext,
  SurfaceBackdropContext,
  SurfaceContentController,
  VolouxContext,
} from "@voloux/ui/surface";

import type { ReactElement } from "react";

import type { PortalContextsProps } from "../types/portal_contexts_props.js";

/** A portal leaves the surface it is declared in, so its content goes back to the page theme. */
export function PortalContexts({ context, children }: PortalContextsProps): ReactElement {
  const textStyle = useMemo(
    () => (context === null ? null : SurfaceContentController.resolvePageTextStyle(context)),
    [context],
  );
  return (
    <VolouxContext value={context}>
      <ConcentricRadiusContext value={null}>
        <SurfaceBackdropContext value={null}>
          <InheritedTextStyleContext value={textStyle}>
            <NativeFlowContext value={NativeFlowResolver.redirect(SCREEN_FLOW, context?.direction)}>
              {children}
            </NativeFlowContext>
          </InheritedTextStyleContext>
        </SurfaceBackdropContext>
      </ConcentricRadiusContext>
    </VolouxContext>
  );
}
