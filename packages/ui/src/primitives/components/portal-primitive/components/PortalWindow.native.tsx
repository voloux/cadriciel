import { useContext, useMemo } from "react";
import { Modal, Pressable, View } from "react-native";

import { NativeOverlayContext, NativeOverlayOutlet } from "@voloux/ui/core";
import { SurfaceContentController, VolouxContext } from "@voloux/ui/surface";

import { stopTouch } from "../utils/stop_touch.js";
import { PortalContexts } from "./PortalContexts.native.js";

import type { ReactElement } from "react";

import type { PortalPrimitiveProps } from "../types/portal_primitive_props.js";

/** Covers the screen with a window of its own, which takes all touches while it is open. */
export function PortalWindow({ onRequestClose, children }: PortalPrimitiveProps): ReactElement {
  const pageContext = SurfaceContentController.resolvePageContext(useContext(VolouxContext));
  const overlays = useContext(NativeOverlayContext);

  // The window starts from the language of the device again, not from the configured direction.
  const windowStyle = useMemo(
    () => ({ flex: 1, direction: pageContext?.direction }),
    [pageContext?.direction],
  );

  return (
    <Modal
      animationType="none"
      onRequestClose={onRequestClose}
      statusBarTranslucent
      transparent
      visible
    >
      <PortalContexts context={pageContext}>
        <View
          // React passes on the touches of the window to the boxes it is declared in.
          onTouchCancel={stopTouch}
          onTouchEnd={stopTouch}
          onTouchMove={stopTouch}
          onTouchStart={stopTouch}
          style={windowStyle}
        >
          {onRequestClose !== undefined ? (
            // The window covers the screen, so nothing else notices a press beside a menu.
            // Dialogs bring a scrim of their own, which lies above this one.
            <Pressable
              accessible={false}
              onPress={onRequestClose}
              style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
            />
          ) : null}
          {children}
          {overlays !== null ? <NativeOverlayOutlet controller={overlays} isWindow /> : null}
        </View>
      </PortalContexts>
    </Modal>
  );
}
