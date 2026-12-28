import { BaseController, WebStyleNormalizer } from "@voloux/ui/core";

import { ViewportKeyboardController } from "../../../controllers/viewport_keyboard_controller.js";
import { TextInputPrimitiveModel } from "../models/text_input_primitive_model.js";
import { resolveCaret } from "../utils/resolve_caret.js";

import type { CSSProperties } from "react";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { TextInputEnterKeyHint } from "../types/text_input_enter_key_hint.js";
import type { TextInputKeyEvent } from "../types/text_input_key_event.js";
import type { TextInputPrimitiveProps } from "../types/text_input_primitive_props.js";
import type { TextInputPrimitiveState } from "../types/text_input_primitive_state.js";
import type { TextSelectionSnapshot } from "../types/text_selection_snapshot.js";

export class TextInputPrimitiveController extends BaseController<
  TextInputPrimitiveState,
  TextInputPrimitiveModel
> {
  static readonly IME_PROCESS_KEY_CODE = TextInputPrimitiveModel.IME_PROCESS_KEY_CODE;

  /** A size that CSS can compare with another one, unlike `inherit` or `larger`. */
  static readonly #COMPARABLE_SIZE = /^(?:\.?\d|(?:calc|clamp|max|min|var)\()/u;

  /** The place before the font of the system in a list of fonts. */
  static readonly #BEFORE_SYSTEM_FONT = /,\s*(?=system-ui|-apple-system|ui-)/u;

  static readonly #KEY_EVENTS = ["keydown", "keypress", "keyup"] as const;

  constructor(initialValue = "") {
    super(new TextInputPrimitiveModel(initialValue));
  }

  /**
   * Browsers paint a field that they have filled in, for example with an address, in their own
   * colors. The stylesheet of the provider keeps its text in `--vx-field-ink` instead.
   */
  static resolveWebStyle(style: PrimitiveStyle | undefined): CSSProperties {
    const base: CSSProperties = {
      // Safari does not let people type where the text of a container cannot be selected.
      userSelect: "text",
      WebkitUserSelect: "text",
      // Browsers reset these in form controls, but typed text is to look like the text around it.
      fontWeight: "inherit",
      fontVariantNumeric: "inherit",
      fontOpticalSizing: "inherit",
    };
    if (style === undefined) {
      return base;
    }
    const resolved = WebStyleNormalizer.normalize(style);
    return {
      ...base,
      ...resolved,
      ...(resolved.color === undefined ? undefined : { "--vx-field-ink": resolved.color }),
    };
  }

  /** The style of an element that people type into. */
  static resolveWebFieldStyle(style: PrimitiveStyle | undefined): CSSProperties {
    const resolved = TextInputPrimitiveController.resolveWebStyle(style);
    return resolved.fontSize === undefined
      ? resolved
      : {
          ...resolved,
          fontSize: TextInputPrimitiveController.resolveWebTextSize(resolved.fontSize),
        };
  }

  /**
   * The style of a field that shows dots. Safari draws them as missing glyphs where the font of the
   * system follows one like Inter that is installed on the computer. The stylesheet of the provider
   * puts `--vx-dots-font` between the two there.
   */
  static resolveWebSecretStyle(style: CSSProperties): CSSProperties {
    return style.fontFamily === undefined
      ? style
      : {
          ...style,
          fontFamily: style.fontFamily.replace(
            TextInputPrimitiveController.#BEFORE_SYSTEM_FONT,
            ", var(--vx-dots-font,) ",
          ),
        };
  }

  /**
   * The text size of a field, which is at least `--vx-field-text-min`. The stylesheet of the
   * provider sets it where a browser would zoom into fields with smaller text.
   */
  static resolveWebTextSize(size: string | number): string {
    const length = typeof size === "number" ? `${String(size)}px` : size;
    return TextInputPrimitiveController.#COMPARABLE_SIZE.test(length)
      ? `max(${length}, var(--vx-field-text-min, 0px))`
      : length;
  }

  /** What is selected in a field, with its text. `null` where the browser does not tell. */
  static readSelection(node: HTMLInputElement | HTMLTextAreaElement): TextSelectionSnapshot | null {
    const { selectionStart: start, selectionEnd: end, value } = node;
    return start === null || end === null || value === "" ? null : { start, end, value };
  }

  /** Selects the same characters again when the field now writes its text in another way. */
  static restoreSelection(
    node: HTMLInputElement | HTMLTextAreaElement,
    { start, end, value }: TextSelectionSnapshot,
  ): void {
    if (node.value === value) {
      return;
    }
    if (start === 0 && end === value.length) {
      node.select();
      return;
    }
    node.setSelectionRange(
      resolveCaret(value, start, node.value),
      resolveCaret(value, end, node.value),
    );
  }

  /**
   * Keeps the rest of a key press from what gets the focus while a field handles the key. Browsers
   * press a button, or start a new line, only with the `keypress` that follows, wherever the focus
   * is by then: Enter would close a dialog and press the button that has opened it once more.
   */
  static confineKeyPress(node: HTMLElement): void {
    const { ownerDocument } = node;
    const handleKey = (next: KeyboardEvent): void => {
      if (next.type === "keypress" || next.repeat) {
        if (!next.composedPath().includes(node)) {
          next.preventDefault();
        }
        return;
      }
      for (const type of TextInputPrimitiveController.#KEY_EVENTS) {
        ownerDocument.removeEventListener(type, handleKey, true);
      }
    };
    for (const type of TextInputPrimitiveController.#KEY_EVENTS) {
      ownerDocument.addEventListener(type, handleKey, true);
    }
  }

  /** Makes a text box as tall as its text. Its own `minHeight` and `maxHeight` still apply. */
  static fitHeight(node: HTMLTextAreaElement): void {
    const { offsetWidth, parentNode } = node;
    if (parentNode === null || !(offsetWidth > 0)) {
      return;
    }
    // Measured on a copy, because the box itself would have to collapse and move the page with it.
    const copy = node.ownerDocument.createElement("textarea");
    copy.className = node.className;
    copy.style.cssText = node.style.cssText;
    Object.assign(copy.style, {
      boxSizing: "border-box",
      height: "0",
      minHeight: "0",
      overflow: "hidden",
      position: "absolute",
      transition: "none",
      visibility: "hidden",
      width: `${String(offsetWidth)}px`,
    });
    // Safari leaves out the padding below a placeholder, so it is measured like a text.
    copy.value = node.value === "" ? node.placeholder : node.value;
    parentNode.append(copy);
    const height = copy.scrollHeight + copy.offsetHeight - copy.clientHeight;
    copy.remove();
    node.style.setProperty("height", `${String(height)}px`);
  }

  /** Takes back what `fitHeight` has set. */
  static restoreHeight(node: HTMLElement, height: number | string | undefined): void {
    if (height === undefined) {
      node.style.removeProperty("height");
    } else {
      node.style.setProperty("height", typeof height === "number" ? `${String(height)}px` : height);
    }
  }

  /** The height of `rows` lines on React Native, where only Android knows such a property. */
  static resolveNativeRowsHeight(rows: number, style: Readonly<Record<string, unknown>>): number {
    return TextInputPrimitiveModel.resolveNativeRowsHeight(rows, style);
  }

  static resolveWebInputType(
    secureTextEntry: boolean | undefined,
    inputType: TextInputPrimitiveProps["inputType"],
  ): string {
    return TextInputPrimitiveModel.resolveWebInputType(secureTextEntry, inputType);
  }

  static resolveWebAutoCorrect(autoCorrect: boolean | undefined): "on" | "off" | undefined {
    return TextInputPrimitiveModel.resolveWebAutoCorrect(autoCorrect);
  }

  /** What the Enter key says in a field that is submitted with it, unless the app decides. */
  static resolveSubmitHint(inputType: TextInputPrimitiveProps["inputType"]): TextInputEnterKeyHint {
    return TextInputPrimitiveModel.resolveSubmitHint(inputType);
  }

  /** Whether the Enter key ends the typing, so that the keyboard on the screen closes with it. */
  static closesKeyboard(enterKeyHint: TextInputEnterKeyHint | undefined): boolean {
    return TextInputPrimitiveModel.closesKeyboard(enterKeyHint);
  }

  /** Closes the keyboard on the screen. A keyboard on the desk keeps the focus in the field. */
  static closeKeyboard(node: HTMLElement): void {
    if (ViewportKeyboardController.isShown()) {
      node.blur();
    }
  }

  static resolveNativeKeyboardType(
    inputType: TextInputPrimitiveProps["inputType"],
    inputMode: TextInputPrimitiveProps["inputMode"],
  ): string {
    return TextInputPrimitiveModel.resolveNativeKeyboardType(inputType, inputMode);
  }

  static resolveNativeReturnKeyType(
    inputType: TextInputPrimitiveProps["inputType"],
    multiline: boolean | undefined,
    enterKeyHint?: TextInputEnterKeyHint,
  ): string {
    return TextInputPrimitiveModel.resolveNativeReturnKeyType(inputType, multiline, enterKeyHint);
  }

  /** What Enter does on React Native: a new line, or the end of the text with or without a blur. */
  static resolveNativeSubmitBehavior(
    multiline: boolean | undefined,
    enterKeyHint: TextInputEnterKeyHint | undefined,
  ): "newline" | "submit" | "blurAndSubmit" {
    return TextInputPrimitiveModel.resolveNativeSubmitBehavior(multiline, enterKeyHint);
  }

  /** The part of `autoComplete` that React Native knows. */
  static resolveNativeAutoComplete(autoComplete: string | undefined): string | undefined {
    return TextInputPrimitiveModel.resolveNativeAutoComplete(autoComplete);
  }

  /** Whether the text is one that no keyboard of a browser would change, such as an address. */
  static isLiteralInput(
    secureTextEntry: boolean | undefined,
    inputType: TextInputPrimitiveProps["inputType"],
  ): boolean {
    return TextInputPrimitiveModel.isLiteralInput(secureTextEntry, inputType);
  }

  /** Whether a key press is Enter and not the one that confirms what an input method suggests. */
  static isEnter(event: {
    readonly key: string;
    readonly isComposing: boolean;
    readonly keyCode: number;
  }): boolean {
    return TextInputPrimitiveModel.isEnter(event);
  }

  static shouldSubmitOnEnter(params: {
    readonly key: string;
    readonly multiline: boolean | undefined;
    readonly defaultPrevented: boolean;
    readonly isComposing: boolean;
    readonly keyCode: number;
    readonly disabled: boolean | undefined;
    readonly readOnly: boolean | undefined;
  }): boolean {
    return TextInputPrimitiveModel.shouldSubmitOnEnter(params);
  }

  static createNativeKeyEvent(key: string, onPreventDefault?: () => void): TextInputKeyEvent {
    return TextInputPrimitiveModel.createNativeKeyEvent(key, onPreventDefault);
  }

  /** Reports Enter as a key, and returns whether the handler has prevented its default. */
  static sendNativeEnter(onKeyDown: (event: TextInputKeyEvent) => void): boolean {
    const outcome = { isPrevented: false };
    onKeyDown(
      TextInputPrimitiveModel.createNativeKeyEvent("Enter", () => {
        outcome.isPrevented = true;
      }),
    );
    return outcome.isPrevented;
  }

  setLatestValue(nextValue: string): void {
    this.model.setLatestValue(nextValue);
  }

  getSubmitValue(controlledValue: string | undefined): string {
    return controlledValue ?? this.model.getState().latestValue;
  }
}
