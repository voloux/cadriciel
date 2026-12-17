import { useCallback, useContext, useEffect, useMemo, useRef } from "react";

import {
  ElectronAdapterContext,
  ElectronBridgeController,
  useMvcController,
} from "@voloux/ui/core";

import { PressablePrimitiveController } from "../controllers/pressable_primitive_controller.js";
import { PressablePrimitive as WebPressablePrimitive } from "./PressablePrimitive.web.js";

import type { ReactElement } from "react";

import type { PressableKeyEvent } from "../types/pressable_key_event.js";
import type { PressablePrimitiveProps } from "../types/pressable_primitive_props.js";

export function PressablePrimitive(props: PressablePrimitiveProps): ReactElement {
  const { ref, href, target, disabled, ariaDisabled, style, onPress, onKeyDown } = props;
  const electronAdapter = useContext(ElectronAdapterContext);
  const [, bridge] = useMvcController(
    () => new ElectronBridgeController(electronAdapter),
    (ctrl) => {
      ctrl.syncAdapter(electronAdapter);
    },
  );

  const nodeRef = useRef<HTMLElement | null>(null);
  const assignRef = useCallback(
    (node: unknown): void => {
      nodeRef.current = node instanceof HTMLElement ? node : null;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  const isExternalLink = PressablePrimitiveController.isExternalHref(href, target);
  const isEffectivelyDisabled = PressablePrimitiveController.isEffectivelyDisabled(
    disabled,
    ariaDisabled,
  );

  useEffect(() => {
    const node = nodeRef.current;
    if (node === null || !isExternalLink || isEffectivelyDisabled) {
      return undefined;
    }

    const handleNativeClick = (event: MouseEvent): void => {
      event.preventDefault();
    };

    node.addEventListener("click", handleNativeClick);
    return (): void => {
      node.removeEventListener("click", handleNativeClick);
    };
  }, [isExternalLink, isEffectivelyDisabled]);

  const handlePress = useCallback((): void => {
    onPress?.();
    if (isExternalLink && !isEffectivelyDisabled && href !== undefined) {
      void bridge.openExternal(href);
    }
  }, [bridge, href, isEffectivelyDisabled, isExternalLink, onPress]);

  const handleKeyDown = useCallback(
    (event: PressableKeyEvent): void => {
      onKeyDown?.(event);
      if (isExternalLink && !isEffectivelyDisabled && event.key === "Enter" && href !== undefined) {
        event.preventDefault();
        onPress?.();
        void bridge.openExternal(href);
      }
    },
    [bridge, href, isEffectivelyDisabled, isExternalLink, onKeyDown, onPress],
  );

  const mergedStyle = useMemo(
    () => PressablePrimitiveController.resolveElectronStyle(style),
    [style],
  );

  return (
    <WebPressablePrimitive
      {...props}
      onKeyDown={isExternalLink ? handleKeyDown : onKeyDown}
      onPress={isExternalLink ? handlePress : onPress}
      ref={assignRef}
      style={mergedStyle}
    />
  );
}
