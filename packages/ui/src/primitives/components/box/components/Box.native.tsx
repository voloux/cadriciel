import { useCallback, useContext, useMemo } from "react";
import { View } from "react-native";

import { InheritedTextStyleContext, useSurfaceVariables } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { BoxController } from "../controllers/box_controller.js";

import type { ReactElement } from "react";
import type { AccessibilityRole, GestureResponderEvent, ViewStyle } from "react-native";

import type { BoxProps } from "../types/box_props.js";

export function Box(props: BoxProps): ReactElement {
  const { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClick } = props;

  const parentInheritedText = useContext(InheritedTextStyleContext);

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
  const normalized = useMemo(
    () => NativeStyleNormalizerController.normalizeViewStyle(props.style, "ltr", surfaceVariables),
    [props.style, surfaceVariables],
  );
  const nativeStyle: ViewStyle | undefined =
    props.style !== undefined ? normalized.viewStyle : undefined;

  const hasExtractedText = Object.keys(normalized.extractedTextStyle).length > 0;
  const mergedTextStyle = useMemo(
    () =>
      hasExtractedText
        ? NativeStyleNormalizerController.mergeInheritedTextStyle(
            parentInheritedText,
            normalized.extractedTextStyle,
          )
        : null,
    [hasExtractedText, parentInheritedText, normalized.extractedTextStyle],
  );

  const hasPointerHandlers =
    onPointerDown !== undefined ||
    onPointerMove !== undefined ||
    onPointerUp !== undefined ||
    onPointerCancel !== undefined ||
    onClick !== undefined;

  const shouldSetResponder = useCallback((): boolean => true, []);

  const handleResponderGrant = useCallback(
    (event: GestureResponderEvent): void => {
      onPointerDown?.(
        BoxController.createNativePointerEvent(event.nativeEvent.pageX, event.nativeEvent.pageY),
      );
    },
    [onPointerDown],
  );

  const handleResponderMove = useCallback(
    (event: GestureResponderEvent): void => {
      onPointerMove?.(
        BoxController.createNativePointerEvent(event.nativeEvent.pageX, event.nativeEvent.pageY),
      );
    },
    [onPointerMove],
  );

  const handleResponderRelease = useCallback(
    (event: GestureResponderEvent): void => {
      const pointerEvent = BoxController.createNativePointerEvent(
        event.nativeEvent.pageX,
        event.nativeEvent.pageY,
      );
      onPointerUp?.(pointerEvent);
      onClick?.(pointerEvent);
    },
    [onPointerUp, onClick],
  );

  const handleResponderTerminate = useCallback(
    (event: GestureResponderEvent): void => {
      onPointerCancel?.(
        BoxController.createNativePointerEvent(event.nativeEvent.pageX, event.nativeEvent.pageY),
      );
    },
    [onPointerCancel],
  );

  const accessibilityRole: AccessibilityRole | undefined = a11y.accessibilityRole;

  const content =
    mergedTextStyle !== null ? (
      <InheritedTextStyleContext value={mergedTextStyle}>
        {props.children}
      </InheritedTextStyleContext>
    ) : (
      props.children
    );

  return (
    <View
      accessibilityElementsHidden={props.ariaHidden}
      accessibilityLabel={a11y.accessibilityLabel}
      accessibilityLiveRegion={BoxController.resolveLiveRegion(props.ariaLive)}
      accessibilityRole={accessibilityRole}
      accessibilityState={a11y.accessibilityState}
      accessibilityValue={a11y.accessibilityValue}
      accessibilityViewIsModal={props.ariaModal}
      accessible={props.ariaHidden === true ? undefined : a11y.accessible}
      importantForAccessibility={props.ariaHidden === true ? "no-hide-descendants" : undefined}
      nativeID={props.id}
      onMoveShouldSetResponder={onPointerMove !== undefined ? shouldSetResponder : undefined}
      onResponderGrant={onPointerDown !== undefined ? handleResponderGrant : undefined}
      onResponderMove={onPointerMove !== undefined ? handleResponderMove : undefined}
      onResponderRelease={
        onPointerUp !== undefined || onClick !== undefined ? handleResponderRelease : undefined
      }
      onResponderTerminate={onPointerCancel !== undefined ? handleResponderTerminate : undefined}
      onStartShouldSetResponder={hasPointerHandlers ? shouldSetResponder : undefined}
      ref={props.ref}
      style={nativeStyle}
      testID={props.testId}
    >
      {content}
    </View>
  );
}
