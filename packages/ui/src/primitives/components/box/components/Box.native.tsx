import { useContext, useLayoutEffect, useMemo, useState } from "react";
import { View } from "react-native";

import {
  NativeFlowContext,
  NativeFlowResolver,
  NativeLoopReader,
  composeRefs,
} from "@voloux/ui/core";
import { ContentLayout, useSurfaceVariables } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { BoxController } from "../controllers/box_controller.js";
import { NativePointerController } from "../controllers/native_pointer_controller.js";
import { LoopingView } from "./LoopingView.native.js";

import type { ReactElement } from "react";
import type { ViewProps, ViewStyle } from "react-native";

import type { BoxProps } from "../types/box_props.js";

export function Box(props: BoxProps): ReactElement {
  const { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClick, holdsTouch, ref } =
    props;
  const { onPointerEnter, onPointerLeave } = props;

  const a11y = useMemo(
    () =>
      BoxController.buildNativeAccessibility({
        role: props.role,
        ariaLabel: props.ariaLabel,
        ariaDisabled: props.ariaDisabled,
        ariaSelected: props.ariaSelected,
        ariaPressed: props.ariaPressed,
        ariaChecked: props.ariaChecked,
        ariaBusy: props.ariaBusy,
        ariaExpanded: props.ariaExpanded,
        ariaValueMin: props.ariaValueMin,
        ariaValueMax: props.ariaValueMax,
        ariaValueNow: props.ariaValueNow,
        ariaValueText: props.ariaValueText,
      }),
    [
      props.role,
      props.ariaLabel,
      props.ariaDisabled,
      props.ariaSelected,
      props.ariaPressed,
      props.ariaChecked,
      props.ariaBusy,
      props.ariaExpanded,
      props.ariaValueMin,
      props.ariaValueMax,
      props.ariaValueNow,
      props.ariaValueText,
    ],
  );

  const surfaceVariables = useSurfaceVariables();
  const flow = NativeFlowResolver.redirect(useContext(NativeFlowContext), props.dir);
  const nativeStyle = useMemo<ViewStyle | undefined>(() => {
    const style = NativeStyleNormalizerController.normalizeFrameStyle(
      props.style,
      surfaceVariables,
      flow,
    );
    return props.dir === "ltr" || props.dir === "rtl" ? { ...style, direction: props.dir } : style;
  }, [props.dir, props.style, surfaceVariables, flow]);

  const hasPointerHandlers =
    onPointerDown !== undefined ||
    onPointerMove !== undefined ||
    onPointerUp !== undefined ||
    onPointerCancel !== undefined ||
    onPointerEnter !== undefined ||
    onPointerLeave !== undefined ||
    onClick !== undefined;

  // oxlint-disable-next-line react/hook-use-state -- Controller instance is initialized once per mount and never replaced.
  const [pointer] = useState(() => new NativePointerController());
  const touchAction = props.style?.touchAction;
  useLayoutEffect(() => {
    pointer.syncOptions({
      holdsTouch,
      onClick,
      onPointerCancel,
      onPointerDown,
      onPointerEnter,
      onPointerLeave,
      onPointerMove,
      onPointerUp,
      touchAction,
    });
  }, [
    holdsTouch,
    onClick,
    onPointerCancel,
    onPointerDown,
    onPointerEnter,
    onPointerLeave,
    onPointerMove,
    onPointerUp,
    pointer,
    touchAction,
  ]);
  const assignRef = useMemo(() => composeRefs(pointer.attachNode, ref), [pointer, ref]);

  const animation = props.style?.animation;
  const animationPlayState = props.style?.animationPlayState;
  const loop = useMemo(
    () => NativeLoopReader.read({ animation, animationPlayState }),
    [animation, animationPlayState],
  );

  const viewProps: ViewProps = {
    accessibilityElementsHidden: props.ariaHidden,
    accessibilityLabel: a11y.accessibilityLabel,
    accessibilityLiveRegion: BoxController.resolveLiveRegion(props.ariaLive),
    accessibilityRole: a11y.accessibilityRole,
    accessibilityState: a11y.accessibilityState,
    accessibilityValue: a11y.accessibilityValue,
    accessibilityViewIsModal: props.ariaModal,
    accessible: props.ariaHidden === true ? undefined : a11y.accessible,
    importantForAccessibility: props.ariaHidden === true ? "no-hide-descendants" : undefined,
    nativeID: props.id,
    testID: props.testId,
    ...(hasPointerHandlers ? pointer.handlers : undefined),
  };
  const content = (
    <ContentLayout dir={props.dir} style={props.style}>
      {props.children}
    </ContentLayout>
  );

  return loop === undefined ? (
    <View {...viewProps} ref={assignRef} style={nativeStyle}>
      {content}
    </View>
  ) : (
    <LoopingView {...viewProps} loop={loop} ref={assignRef} style={nativeStyle}>
      {content}
    </LoopingView>
  );
}
