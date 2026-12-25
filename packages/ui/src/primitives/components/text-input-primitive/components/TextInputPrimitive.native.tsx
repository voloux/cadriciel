import { useCallback, useContext, useMemo } from "react";
import { TextInput } from "react-native";

import { NativeFlowContext, useControlRegistration, useMvcController } from "@voloux/ui/core";
import { InheritedTextStyleContext, useSurfaceVariables, VolouxContext } from "@voloux/ui/surface";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { TextInputPrimitiveController } from "../controllers/text_input_primitive_controller.js";

import type { ReactElement } from "react";
import type { NativeSyntheticEvent, TextStyle } from "react-native";

import type { TextInputPrimitiveProps } from "../types/text_input_primitive_props.js";

export function TextInputPrimitive(props: TextInputPrimitiveProps): ReactElement {
  const { onChangeText, onKeyDown, onSubmit, value } = props;
  useControlRegistration();
  const [, controller] = useMvcController(
    () => new TextInputPrimitiveController(value ?? props.defaultValue ?? ""),
  );
  const volouxCtx = useContext(VolouxContext);
  const inheritedTextStyle = useContext(InheritedTextStyleContext);
  const surfaceVariables = useSurfaceVariables();
  const flow = useContext(NativeFlowContext);

  const handleChangeText = useCallback(
    (nextValue: string): void => {
      controller.setLatestValue(nextValue);
      onChangeText?.(nextValue);
    },
    [controller, onChangeText],
  );

  const handleSubmitEditing = useCallback((): void => {
    onSubmit?.(controller.getSubmitValue(value));
  }, [controller, onSubmit, value]);

  const handleKeyPress = useCallback(
    (event: NativeSyntheticEvent<{ readonly key: string }>): void => {
      if (onKeyDown === undefined) {
        return;
      }
      onKeyDown(TextInputPrimitiveController.createNativeKeyEvent(event.nativeEvent.key));
    },
    [onKeyDown],
  );

  const { autoGrow, dir, multiline, rows, style } = props;
  const nativeStyle: TextStyle | undefined = useMemo(() => {
    const ownStyle = NativeStyleNormalizerController.normalizeTextStyle(
      style,
      NativeStyleNormalizerController.inheritedToRecord(inheritedTextStyle),
      surfaceVariables,
      flow,
    );
    const textStyle: TextStyle =
      dir === undefined ? ownStyle : { ...ownStyle, writingDirection: dir };
    if (multiline !== true) {
      return textStyle;
    }
    if (autoGrow === true) {
      // A multiline `TextInput` without a height is as tall as its text.
      return { ...textStyle, height: undefined };
    }
    if (rows === undefined || textStyle.height !== undefined) {
      return textStyle;
    }
    const rowsHeight = TextInputPrimitiveController.resolveNativeRowsHeight(rows, textStyle);
    const fills = textStyle.flex !== undefined || textStyle.flexGrow !== undefined;
    return fills ? { minHeight: rowsHeight, ...textStyle } : { ...textStyle, height: rowsHeight };
  }, [autoGrow, dir, multiline, rows, style, inheritedTextStyle, surfaceVariables, flow]);

  const editable = props.disabled !== true && props.readOnly !== true;
  const keyboardType = TextInputPrimitiveController.resolveNativeKeyboardType(
    props.inputType,
    props.inputMode,
  );
  const returnKeyType = TextInputPrimitiveController.resolveNativeReturnKeyType(
    props.inputType,
    props.multiline,
  );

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
