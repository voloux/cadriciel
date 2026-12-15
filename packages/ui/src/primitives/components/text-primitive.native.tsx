import { useContext, useMemo } from "react";
import { Text } from "react-native";

import { mapAriaToNativeAccessibility } from "@voloux/ui/core";
import { InheritedTextStyleContext, VolouxContext } from "@voloux/ui/surface";

import { normalizeNativeTextStyle } from "../utils/normalize-native-text-style.js";

import type { ReactElement } from "react";
import type { AccessibilityRole, TextStyle } from "react-native";

import type { InheritedTextStyle } from "@voloux/ui/surface";

import type { TextPrimitiveProps } from "../types/text-primitive-props.js";

function resolveTextRole(
  as: TextPrimitiveProps["as"],
  role: string | undefined,
): AccessibilityRole {
  if (role !== undefined) {
    const mapped = mapAriaToNativeAccessibility({ role }).accessibilityRole;
    if (mapped !== undefined) {
      return mapped;
    }
  }
  if (as === "h1" || as === "h2" || as === "h3" || as === "h4" || as === "h5" || as === "h6") {
    return "header";
  }
  return "text";
}

function inheritedToRecord(inherited: InheritedTextStyle | null): Record<string, unknown> | null {
  if (inherited === null) {
    return null;
  }
  const record: Record<string, unknown> = {};
  if (inherited.color !== undefined) {
    record.color = inherited.color;
  }
  if (inherited.fontFamily !== undefined) {
    record.fontFamily = inherited.fontFamily;
  }
  if (inherited.fontSize !== undefined) {
    record.fontSize = inherited.fontSize;
  }
  if (inherited.fontWeight !== undefined) {
    record.fontWeight = String(inherited.fontWeight);
  }
  if (inherited.lineHeight !== undefined) {
    record.lineHeight = inherited.lineHeight;
  }
  if (inherited.letterSpacing !== undefined) {
    record.letterSpacing = inherited.letterSpacing;
  }
  return record;
}

export function TextPrimitive(props: TextPrimitiveProps): ReactElement {
  const inheritedTextStyle = useContext(InheritedTextStyleContext);
  const volouxCtx = useContext(VolouxContext);

  const nativeStyle: TextStyle | undefined = useMemo(() => {
    if (props.style === undefined && inheritedTextStyle === null) {
      return undefined;
    }
    return normalizeNativeTextStyle(props.style, inheritedToRecord(inheritedTextStyle));
  }, [props.style, inheritedTextStyle]);

  const accessibilityRole = resolveTextRole(props.as, props.role);

  return (
    <Text
      accessibilityLabel={props.ariaLabel}
      accessibilityRole={accessibilityRole}
      ellipsizeMode={props.numberOfLines !== undefined ? "tail" : undefined}
      maxFontSizeMultiplier={volouxCtx?.config.typography.maxFontScale}
      nativeID={props.id}
      numberOfLines={props.numberOfLines}
      ref={props.ref}
      selectable={props.selectable}
      style={nativeStyle}
      testID={props.testId}
    >
      {props.children}
    </Text>
  );
}
