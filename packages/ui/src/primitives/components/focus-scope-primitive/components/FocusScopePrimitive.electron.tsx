import { useContext, useEffect } from "react";

import {
  ElectronAdapterContext,
  ElectronBridgeController,
  useMvcController,
} from "@voloux/ui/core";

import { FocusScopePrimitiveController } from "../controllers/focus_scope_primitive_controller.js";
import { FocusScopePrimitive as WebFocusScopePrimitive } from "./FocusScopePrimitive.web.js";

import type { ReactElement } from "react";

import type { RuntimePlatformState } from "@voloux/ui/core";

import type { FocusScopePrimitiveProps } from "../types/focus_scope_primitive_props.js";
import type { FocusScopePrimitiveState } from "../types/focus_scope_primitive_state.js";

export function FocusScopePrimitive(props: FocusScopePrimitiveProps): ReactElement {
  const electronAdapter = useContext(ElectronAdapterContext);
  const [bridgeState] = useMvcController<RuntimePlatformState, ElectronBridgeController>(
    () => new ElectronBridgeController(electronAdapter),
    (ctrl) => {
      ctrl.syncAdapter(electronAdapter);
    },
  );
  const [scopeState, scopeController] = useMvcController<
    FocusScopePrimitiveState,
    FocusScopePrimitiveController
  >(() => new FocusScopePrimitiveController({ windowFocused: bridgeState.isWindowFocused }));

  useEffect(() => {
    scopeController.setWindowFocused(bridgeState.isWindowFocused);
  }, [bridgeState.isWindowFocused, scopeController]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    const handleBlur = (): void => {
      scopeController.setWindowFocused(false);
    };
    const handleFocus = (): void => {
      scopeController.setWindowFocused(true);
    };

    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    return (): void => {
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
    };
  }, [scopeController]);

  const isWindowFocused = scopeState.windowFocused;
  const effectiveProps: FocusScopePrimitiveProps = {
    ...props,
    autoFocus: isWindowFocused ? props.autoFocus : false,
    restoreFocus: isWindowFocused ? props.restoreFocus : false,
    trapped: isWindowFocused ? props.trapped : false,
  };

  return <WebFocusScopePrimitive {...effectiveProps} />;
}
