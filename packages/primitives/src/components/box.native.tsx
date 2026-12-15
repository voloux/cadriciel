import { useCallback, useContext, useMemo } from "react";
import { View } from "react-native";

import { mapAriaToNativeAccessibility } from "@voloux/core";
import { InheritedTextStyleContext } from "@voloux/surface";

import { normalizeNativeViewStyle } from "../utils/normalize-native-view-style.js";

import type { ReactElement } from "react";
import type { AccessibilityRole, GestureResponderEvent, ViewStyle } from "react-native";

import type { InheritedTextStyle } from "@voloux/surface";

import type { BoxProps } from "../types/box-props.js";

function resolveLiveRegion(
  ariaLive: BoxProps["ariaLive"],
): "none" | "polite" | "assertive" | undefined {
  if (ariaLive === "polite") {
    return "polite";
  }
  if (ariaLive === "assertive") {
    return "assertive";
  }
  if (ariaLive === "off") {
    return "none";
  }
  return undefined;
}

function noop(): void {
  // No-op for synthetic pointer event preventDefault/stopPropagation on React Native.
}

function toPointerEvent(event: GestureResponderEvent): {
  readonly clientX: number;
  readonly clientY: number;
  readonly button: number;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
} {
  return {
    clientX: event.nativeEvent.pageX,
    clientY: event.nativeEvent.pageY,
    button: 0,
    preventDefault: noop,
    stopPropagation: noop,
  };
}

function mergeInheritedTextStyle(
  parent: InheritedTextStyle | null,
  extracted: Record<string, unknown>,
): InheritedTextStyle {
  return {
    color: typeof extracted.color === "string" ? extracted.color : parent?.color,
    fontFamily:
      typeof extracted.fontFamily === "string" ? extracted.fontFamily : parent?.fontFamily,
    fontSize: typeof extracted.fontSize === "number" ? extracted.fontSize : parent?.fontSize,
    fontWeight:
      typeof extracted.fontWeight === "string" || typeof extracted.fontWeight === "number"
        ? extracted.fontWeight
        : parent?.fontWeight,
    lineHeight:
      typeof extracted.lineHeight === "number" ? extracted.lineHeight : parent?.lineHeight,
    letterSpacing:
      typeof extracted.letterSpacing === "number" ? extracted.letterSpacing : parent?.letterSpacing,
  };
}

export function Box(props: BoxProps): ReactElement {
  const { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClick } = props;

  const parentInheritedText = useContext(InheritedTextStyleContext);

  const a11y = useMemo(
    () =>
      mapAriaToNativeAccessibility({
        role: props.role,
        "aria-label": props.ariaLabel,
        "aria-disabled": props.ariaDisabled,
        "aria-selected": props.ariaSelected,
        "aria-checked": props.ariaChecked,
        "aria-busy": props.ariaBusy,
        "aria-expanded": props.ariaExpanded,
        "aria-valuemin": props.ariaValueMin,
        "aria-valuemax": props.ariaValueMax,
        "aria-valuenow": props.ariaValueNow,
        "aria-valuetext": props.ariaValueText,
      }),
    [
      props.role,
      props.ariaLabel,
      props.ariaDisabled,
      props.ariaSelected,
      props.ariaChecked,
      props.ariaBusy,
      props.ariaExpanded,
      props.ariaValueMin,
      props.ariaValueMax,
      props.ariaValueNow,
      props.ariaValueText,
    ],
  );

  const normalized = useMemo(() => normalizeNativeViewStyle(props.style), [props.style]);
  const nativeStyle: ViewStyle | undefined =
    props.style !== undefined ? normalized.viewStyle : undefined;

  const hasExtractedText = Object.keys(normalized.extractedTextStyle).length > 0;
  const mergedTextStyle = useMemo(
    () =>
      hasExtractedText
        ? mergeInheritedTextStyle(parentInheritedText, normalized.extractedTextStyle)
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
      onPointerDown?.(toPointerEvent(event));
    },
    [onPointerDown],
  );

  const handleResponderMove = useCallback(
    (event: GestureResponderEvent): void => {
      onPointerMove?.(toPointerEvent(event));
    },
    [onPointerMove],
  );

  const handleResponderRelease = useCallback(
    (event: GestureResponderEvent): void => {
      const pointerEvent = toPointerEvent(event);
      onPointerUp?.(pointerEvent);
      onClick?.(pointerEvent);
    },
    [onPointerUp, onClick],
  );

  const handleResponderTerminate = useCallback(
    (event: GestureResponderEvent): void => {
      onPointerCancel?.(toPointerEvent(event));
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
      accessibilityLiveRegion={resolveLiveRegion(props.ariaLive)}
      accessibilityRole={accessibilityRole}
      accessibilityState={a11y.accessibilityState}
      accessibilityValue={a11y.accessibilityValue}
      accessibilityViewIsModal={props.ariaModal}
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
      pointerEvents={props.style?.pointerEvents}
      ref={props.ref}
      style={nativeStyle}
      testID={props.testId}
    >
      {content}
    </View>
  );
}
