import { useCallback, useContext, useMemo } from "react";
import { Linking, Pressable } from "react-native";

import { InheritedTextStyleContext, useSurfaceVariables } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { PressablePrimitiveController } from "../controllers/pressable_primitive_controller.js";

import type { ReactElement } from "react";
import type { AccessibilityRole, ViewStyle } from "react-native";

import type { PressablePrimitiveProps } from "../types/pressable_primitive_props.js";

export function PressablePrimitive(props: PressablePrimitiveProps): ReactElement {
  const {
    ref,
    href,
    disabled,
    ariaDisabled,
    ariaBusy,
    hitSlop,
    role,
    ariaLabel,
    ariaLabelledBy,
    ariaPressed,
    ariaExpanded,
    ariaSelected,
    ariaChecked,
    id,
    testId,
    style,
    onPress,
    onPressIn,
    onPressOut,
    onLongPress,
    onHoverIn,
    onHoverOut,
    onFocus,
    onBlur,
    children,
  } = props;

  const parentInheritedText = useContext(InheritedTextStyleContext);
  const isEffectivelyDisabled = PressablePrimitiveController.isEffectivelyDisabled(
    disabled,
    ariaDisabled,
  );

  const a11y = useMemo(
    () =>
      PressablePrimitiveController.buildNativeAccessibility({
        role,
        href,
        ariaLabel,
        disabled,
        ariaDisabled,
        ariaBusy,
        ariaSelected,
        ariaPressed,
        ariaChecked,
        ariaExpanded,
      }),
    [
      role,
      href,
      ariaLabel,
      disabled,
      ariaDisabled,
      ariaBusy,
      ariaSelected,
      ariaPressed,
      ariaChecked,
      ariaExpanded,
    ],
  );

  const handlePress = useCallback((): void => {
    if (isEffectivelyDisabled) {
      return;
    }
    onPress?.();
    const safeHref = PressablePrimitiveController.sanitizeHref(href);
    if (PressablePrimitiveController.shouldOpenNativeUrl(safeHref) && safeHref !== undefined) {
      void PressablePrimitiveController.openNativeUrlSafely(safeHref, async (url) =>
        Linking.openURL(url),
      );
    }
  }, [isEffectivelyDisabled, onPress, href]);

  const handlePressIn = useCallback((): void => {
    if (!isEffectivelyDisabled) {
      onPressIn?.();
    }
  }, [isEffectivelyDisabled, onPressIn]);

  const handlePressOut = useCallback((): void => {
    if (!isEffectivelyDisabled) {
      onPressOut?.();
    }
  }, [isEffectivelyDisabled, onPressOut]);

  const handleLongPress = useCallback((): void => {
    if (!isEffectivelyDisabled) {
      onLongPress?.();
    }
  }, [isEffectivelyDisabled, onLongPress]);

  const surfaceVariables = useSurfaceVariables();
  const normalized = useMemo(
    () => NativeStyleNormalizerController.normalizeViewStyle(style, "ltr", surfaceVariables),
    [style, surfaceVariables],
  );
  const nativeStyle: ViewStyle | undefined = style !== undefined ? normalized.viewStyle : undefined;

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

  const accessibilityRole: AccessibilityRole | undefined = a11y.accessibilityRole;

  const content =
    mergedTextStyle !== null ? (
      <InheritedTextStyleContext value={mergedTextStyle}>{children}</InheritedTextStyleContext>
    ) : (
      children
    );

  return (
    <Pressable
      accessibilityLabel={a11y.accessibilityLabel}
      accessibilityLabelledBy={ariaLabelledBy?.split(" ")}
      accessibilityRole={accessibilityRole}
      accessibilityState={a11y.accessibilityState}
      disabled={disabled === true}
      hitSlop={hitSlop}
      nativeID={id}
      onBlur={onBlur}
      onFocus={onFocus}
      onHoverIn={onHoverIn}
      onHoverOut={onHoverOut}
      onLongPress={onLongPress !== undefined ? handleLongPress : undefined}
      onPress={handlePress}
      onPressIn={onPressIn !== undefined ? handlePressIn : undefined}
      onPressOut={onPressOut !== undefined ? handlePressOut : undefined}
      ref={ref}
      style={nativeStyle}
      testID={testId}
    >
      {content}
    </Pressable>
  );
}
