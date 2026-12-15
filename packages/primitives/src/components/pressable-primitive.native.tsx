import { useCallback, useContext, useMemo } from "react";
import { Linking, Pressable } from "react-native";

import { mapAriaToNativeAccessibility } from "@voloux/core";
import { InheritedTextStyleContext } from "@voloux/surface";

import { normalizeNativeViewStyle } from "../utils/normalize-native-view-style.js";

import type { ReactElement } from "react";
import type { AccessibilityRole, ViewStyle } from "react-native";

import type { InheritedTextStyle } from "@voloux/surface";

import type { PressablePrimitiveProps } from "../types/pressable-primitive-props.js";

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

async function openUrlSafely(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    // Ignore invalid or unhandled URLs on native.
  }
}

export function PressablePrimitive(props: PressablePrimitiveProps): ReactElement {
  const {
    ref,
    href,
    disabled,
    ariaDisabled,
    hitSlop,
    role,
    ariaLabel,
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
  const isEffectivelyDisabled = disabled === true || ariaDisabled === true;
  const resolvedSelected = ariaSelected ?? (ariaPressed === true ? true : undefined);

  const a11y = useMemo(
    () =>
      mapAriaToNativeAccessibility({
        role: role ?? (href !== undefined ? "link" : "button"),
        "aria-label": ariaLabel,
        "aria-disabled": isEffectivelyDisabled,
        "aria-selected": resolvedSelected,
        "aria-checked": ariaChecked,
        "aria-expanded": ariaExpanded,
      }),
    [role, href, ariaLabel, isEffectivelyDisabled, resolvedSelected, ariaChecked, ariaExpanded],
  );

  const handlePress = useCallback((): void => {
    if (isEffectivelyDisabled) {
      return;
    }
    onPress?.();
    if (href !== undefined && href.length > 0 && !href.startsWith("#")) {
      void openUrlSafely(href);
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

  const normalized = useMemo(() => normalizeNativeViewStyle(style), [style]);
  const nativeStyle: ViewStyle | undefined = style !== undefined ? normalized.viewStyle : undefined;

  const hasExtractedText = Object.keys(normalized.extractedTextStyle).length > 0;
  const mergedTextStyle = useMemo(
    () =>
      hasExtractedText
        ? mergeInheritedTextStyle(parentInheritedText, normalized.extractedTextStyle)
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
