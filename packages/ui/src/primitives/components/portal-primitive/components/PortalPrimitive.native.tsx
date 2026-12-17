import { Modal } from "react-native";

import type { ReactNode } from "react";

import type { PortalPrimitiveProps } from "../types/portal_primitive_props.js";

export function PortalPrimitive(props: PortalPrimitiveProps): ReactNode {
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
      {props.children}
    </Modal>
  );
}
