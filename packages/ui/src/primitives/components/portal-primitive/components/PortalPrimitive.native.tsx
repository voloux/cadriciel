import { useContext, useMemo } from "react";
import { Modal, Pressable, View } from "react-native";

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

import { stopTouch } from "../utils/stop_touch.js";

import type { ReactNode } from "react";

import type { PortalPrimitiveProps } from "../types/portal_primitive_props.js";

export function PortalPrimitive(props: PortalPrimitiveProps): ReactNode {
  // A portal leaves the surface it is declared in, so it goes back to the page theme.
  const pageContext = SurfaceContentController.resolvePageContext(useContext(VolouxContext));

  // The window starts from the language of the device again, not from the configured direction.
  const windowStyle = useMemo(
    () => ({ flex: 1, direction: pageContext?.direction }),
    [pageContext?.direction],
  );

  const textStyle = useMemo(
    () =>
      pageContext === null ? null : SurfaceContentController.resolvePageTextStyle(pageContext),
    [pageContext],
  );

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
          <SurfaceBackdropContext value={null}>
            <InheritedTextStyleContext value={textStyle}>
              <NativeFlowContext
                value={NativeFlowResolver.redirect(SCREEN_FLOW, pageContext?.direction)}
              >
                <View
                  // React passes on the touches of the window to the boxes it is declared in.
                  onTouchCancel={stopTouch}
                  onTouchEnd={stopTouch}
                  onTouchMove={stopTouch}
                  onTouchStart={stopTouch}
                  style={windowStyle}
                >
                  {props.onRequestClose !== undefined ? (
                    // The window covers the screen, so nothing else notices a press beside a menu.
                    // Dialogs bring a scrim of their own, which lies above this one.
                    <Pressable
                      accessible={false}
                      onPress={props.onRequestClose}
                      style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
                    />
                  ) : null}
                  {props.children}
                </View>
              </NativeFlowContext>
            </InheritedTextStyleContext>
          </SurfaceBackdropContext>
        </ConcentricRadiusContext>
      </VolouxContext>
    </Modal>
  );
}
