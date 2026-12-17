import { useCallback, useContext } from "react";

import {
  ElectronAdapterContext,
  ElectronBridgeController,
  useMvcController,
} from "@voloux/ui/core";

import { RichTextInputPrimitive as WebRichTextInputPrimitive } from "./RichTextInputPrimitive.web.js";

import type { ReactElement } from "react";

import type { RichTextInputPrimitiveProps } from "../types/rich_text_input_primitive_props.js";

/** Electron reuses the web surface but opens activated links through the system browser. */
export function RichTextInputPrimitive(props: RichTextInputPrimitiveProps): ReactElement {
  const { onLinkActivate } = props;
  const electronAdapter = useContext(ElectronAdapterContext);
  const [, bridge] = useMvcController(
    () => new ElectronBridgeController(electronAdapter),
    (ctrl) => {
      ctrl.syncAdapter(electronAdapter);
    },
  );

  const handleLinkActivate = useCallback(
    (href: string): void => {
      if (onLinkActivate !== undefined) {
        onLinkActivate(href);
        return;
      }
      void bridge.openExternal(href);
    },
    [bridge, onLinkActivate],
  );

  return <WebRichTextInputPrimitive {...props} onLinkActivate={handleLinkActivate} />;
}
