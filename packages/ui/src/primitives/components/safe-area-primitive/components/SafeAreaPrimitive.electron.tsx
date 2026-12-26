import { useContext, useMemo } from "react";

import {
  ElectronAdapterContext,
  ElectronBridgeController,
  useMvcController,
} from "@voloux/ui/core";
import { VolouxContext } from "@voloux/ui/surface";

import { SafeAreaPrimitiveController } from "../controllers/safe_area_primitive_controller.js";
import { SafeAreaPrimitive as WebSafeAreaPrimitive } from "./SafeAreaPrimitive.web.js";

import type { ReactElement } from "react";

import type { SafeAreaPrimitiveProps } from "../types/safe_area_primitive_props.js";

export function SafeAreaPrimitive(props: SafeAreaPrimitiveProps): ReactElement {
  const electronAdapter = useContext(ElectronAdapterContext);
  const [, bridge] = useMvcController(
    () => new ElectronBridgeController(electronAdapter),
    (ctrl) => {
      ctrl.syncAdapter(electronAdapter);
    },
  );
  const titleBarInsets = bridge.getTitleBarInsets();

  const direction = useContext(VolouxContext)?.direction;
  const mergedStyle = useMemo(
    () =>
      SafeAreaPrimitiveController.resolveElectronStyle(
        props.edges,
        titleBarInsets,
        props.style,
        direction,
      ),
    [direction, props.edges, titleBarInsets, props.style],
  );

  return (
    <WebSafeAreaPrimitive edges={[]} style={mergedStyle} testId={props.testId}>
      {props.children}
    </WebSafeAreaPrimitive>
  );
}
