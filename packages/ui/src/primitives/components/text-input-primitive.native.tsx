import { useCallback, useContext, useMemo, useRef } from "react";
import { TextInput } from "react-native";

import { InheritedTextStyleContext, VolouxContext } from "@voloux/ui/surface";

import { normalizeNativeTextStyle } from "../utils/normalize-native-text-style.js";

import type { ReactElement } from "react";
import type { NativeSyntheticEvent, TextStyle } from "react-native";

import type { InheritedTextStyle } from "@voloux/ui/surface";

import type { TextInputPrimitiveProps } from "../types/text-input-primitive-props.js";

function resolveKeyboardType(
  inputType: TextInputPrimitiveProps["inputType"],
  inputMode: TextInputPrimitiveProps["inputMode"],
): string {
  if (inputMode === "numeric" || inputType === "number") {
    return "numeric";
  }
  if (inputMode === "decimal") {
    return "decimal-pad";
  }
  if (inputMode === "email" || inputType === "email") {
    return "email-address";
  }
  if (inputMode === "tel" || inputType === "tel") {
    return "phone-pad";
  }
  if (inputMode === "url" || inputType === "url") {
    return "url";
  }
  return "default";
}

function resolveReturnKeyType(
  inputType: TextInputPrimitiveProps["inputType"],
  multiline: boolean | undefined,
): string {
  if (multiline === true) {
    return "default";
  }
  if (inputType === "search") {
    return "search";
  }
  return "done";
}

function noop(): void {
  // No-op for synthetic key event preventDefault/stopPropagation on React Native.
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

export function TextInputPrimitive(props: TextInputPrimitiveProps): ReactElement {
  const { onChangeText, onKeyDown, onSubmit, value } = props;
  const latestValueRef = useRef<string>(value ?? props.defaultValue ?? "");
  const volouxCtx = useContext(VolouxContext);
  const inheritedTextStyle = useContext(InheritedTextStyleContext);

  const handleChangeText = useCallback(
    (nextValue: string): void => {
      latestValueRef.current = nextValue;
      onChangeText?.(nextValue);
    },
    [onChangeText],
  );

  const handleSubmitEditing = useCallback((): void => {
    const current = value ?? latestValueRef.current;
    onSubmit?.(current);
  }, [onSubmit, value]);

  const handleKeyPress = useCallback(
    (event: NativeSyntheticEvent<{ readonly key: string }>): void => {
      if (onKeyDown === undefined) {
        return;
      }
      const key = event.nativeEvent.key;
      onKeyDown({
        key,
        code: key,
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        preventDefault: noop,
        stopPropagation: noop,
      });
    },
    [onKeyDown],
  );

  const nativeStyle: TextStyle | undefined = useMemo(() => {
    if (props.style === undefined && inheritedTextStyle === null) {
      return undefined;
    }
    return normalizeNativeTextStyle(props.style, inheritedToRecord(inheritedTextStyle));
  }, [props.style, inheritedTextStyle]);

  const editable = props.disabled !== true && props.readOnly !== true;
  const keyboardType = resolveKeyboardType(props.inputType, props.inputMode);
  const returnKeyType = resolveReturnKeyType(props.inputType, props.multiline);

  return (
    <TextInput
      accessibilityLabel={props.ariaLabel}
      accessibilityState={{ disabled: props.disabled === true }}
      defaultValue={props.defaultValue}
      editable={editable}
      keyboardType={keyboardType}
      maxLength={props.maxLength}
      multiline={props.multiline}
      nativeID={props.id}
      numberOfLines={props.rows}
      onBlur={props.onBlur}
      onChangeText={handleChangeText}
      onFocus={props.onFocus}
      onKeyPress={onKeyDown !== undefined ? handleKeyPress : undefined}
      onSubmitEditing={handleSubmitEditing}
      placeholder={props.placeholder}
      placeholderTextColor={volouxCtx?.activeTokens.foregroundMuted}
      ref={props.ref}
      returnKeyType={returnKeyType}
      secureTextEntry={props.secureTextEntry === true || props.inputType === "password"}
      style={nativeStyle}
      testID={props.testId}
      textAlignVertical={props.multiline === true ? "top" : "center"}
      underlineColorAndroid="transparent"
      value={props.value}
    />
  );
}
