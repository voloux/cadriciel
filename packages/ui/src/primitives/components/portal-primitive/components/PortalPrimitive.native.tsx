import { useContext } from "react";
import { Modal } from "react-native";

import {
  ConcentricRadiusContext,
  SurfaceBackdropContext,
  SurfaceContentController,
  VolouxContext,
} from "@voloux/ui/surface";

import type { ReactNode } from "react";

import type { PortalPrimitiveProps } from "../types/portal_primitive_props.js";

export function PortalPrimitive(props: PortalPrimitiveProps): ReactNode {
  // A portal leaves the surface it is declared in, so it goes back to the page theme.
  const pageContext = SurfaceContentController.resolvePageContext(useContext(VolouxContext));

  if (props.visible === false) {
    return null;
  }

  if (props.disabled === true) {
    return props.children ?? null;
  }

  return (
    <Modal
      animationType="none"
      onRequestClose={props.onRequestClose}
      statusBarTranslucent
      transparent
      visible={props.visible ?? true}
    >
      <VolouxContext value={pageContext}>
        <ConcentricRadiusContext value={null}>
          <SurfaceBackdropContext value={null}>{props.children}</SurfaceBackdropContext>
        </ConcentricRadiusContext>
      </VolouxContext>
    </Modal>
  );
}
