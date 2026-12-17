import { useCallback, useImperativeHandle, useMemo, useRef, useSyncExternalStore } from "react";
import { Text, TextInput } from "react-native";

import { NativeStyleNormalizerController } from "../../../controllers/native_style_normalizer_controller.js";
import { RichTextInputPrimitiveController } from "../controllers/rich_text_input_primitive_controller.js";
import { RichTextInputStyleResolver } from "../styles/rich_text_input_style_resolver.js";

import type { ReactElement } from "react";
import type { NativeSyntheticEvent, TextStyle } from "react-native";

import type { RichTextEngineState } from "@voloux/ui/core";

import type { RichTextInputPrimitiveProps } from "../types/rich_text_input_primitive_props.js";
import type { RichTextNativeInputHandle } from "../types/rich_text_native_input_handle.js";

/**
 * React Native has no editable rich text surface, so the native editor edits the Markdown source
 * directly while styling it live: headings grow, emphasis renders bold or italic, and syntax
 * characters dim. Toolbar commands and shortcuts still go through the shared engine.
 */
export function RichTextInputPrimitive(props: RichTextInputPrimitiveProps): ReactElement {
  const { controller, theme, handleRef, onKeyDown } = props;
  const subscribe = useCallback(
    (listener: () => void): (() => void) => controller.subscribe(listener),
    [controller],
  );
  const getSnapshot = useCallback(
    (): Readonly<RichTextEngineState> => controller.getState(),
    [controller],
  );
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const inputRef = useRef<RichTextNativeInputHandle | null>(null);

  useImperativeHandle(
    handleRef,
    () => ({
      focus: (): void => {
        inputRef.current?.focus?.();
      },
      blur: (): void => {
        inputRef.current?.blur?.();
      },
    }),
    [],
  );

  const assignRef = useCallback((node: unknown): void => {
    inputRef.current = typeof node === "object" && node !== null ? node : null;
  }, []);

  const handleChangeText = useCallback(
    (text: string): void => {
      const current = controller.getState();
      controller.setSource(
        text,
        RichTextInputPrimitiveController.caretAfterChange(
          current.source,
          text,
          current.sourceSelection,
        ),
      );
    },
    [controller],
  );

  const handleSelectionChange = useCallback(
    (
      event: NativeSyntheticEvent<{
        readonly selection: { readonly start: number; readonly end: number };
      }>,
    ): void => {
      controller.setSourceSelection(event.nativeEvent.selection);
    },
    [controller],
  );

  const handleKeyPress = useCallback(
    (event: NativeSyntheticEvent<{ readonly key: string }>): void => {
      onKeyDown?.(
        RichTextInputPrimitiveController.toKeyEvent({
          key: event.nativeEvent.key,
          shiftKey: false,
          metaKey: false,
          ctrlKey: false,
          altKey: false,
        }),
      );
    },
    [onKeyDown],
  );

  const segments = useMemo(
    () =>
      state.segments.map((segment) => (
        <Text
          key={segment.start}
          style={RichTextInputStyleResolver.nativeSegmentStyle(segment, theme)}
        >
          {segment.text}
        </Text>
      )),
    [state.segments, theme],
  );

  const nativeStyle: TextStyle = useMemo(
    () =>
      NativeStyleNormalizerController.normalizeTextStyle(props.style, {
        color: theme.textColor,
        fontFamily: RichTextInputStyleResolver.nativeFontFamily(theme.fontFamily),
        fontSize: theme.fontSize,
        lineHeight: theme.lineHeight,
        padding: theme.padding,
        minHeight: props.minHeight,
        maxHeight: props.maxHeight,
        textAlignVertical: "top",
      }),
    [props.maxHeight, props.minHeight, props.style, theme],
  );

  const editable = !state.disabled && !state.readOnly;

  return (
    <TextInput
      accessibilityLabel={props.ariaLabel}
      accessibilityState={{ disabled: state.disabled }}
      autoCapitalize="sentences"
      autoCorrect
      autoFocus={props.autoFocus}
      editable={editable}
      multiline
      nativeID={props.id}
      onBlur={props.onBlur}
      onChangeText={handleChangeText}
      onFocus={props.onFocus}
      onKeyPress={onKeyDown === undefined ? undefined : handleKeyPress}
      onSelectionChange={handleSelectionChange}
      placeholder={props.placeholder}
      placeholderTextColor={theme.placeholderColor}
      ref={assignRef}
      scrollEnabled={props.maxHeight !== undefined}
      selection={state.sourceSelection}
      spellCheck={props.spellCheck !== false}
      style={nativeStyle}
      testID={props.testId}
      textAlignVertical="top"
      underlineColorAndroid="transparent"
    >
      {segments}
    </TextInput>
  );
}
