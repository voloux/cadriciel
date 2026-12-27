import { BaseModel } from "@voloux/ui/core";

import type { TextInputEnterKeyHint } from "../types/text_input_enter_key_hint.js";
import type { TextInputKeyEvent } from "../types/text_input_key_event.js";
import type { TextInputPrimitiveState } from "../types/text_input_primitive_state.js";

export class TextInputPrimitiveModel extends BaseModel<TextInputPrimitiveState> {
  static readonly IME_PROCESS_KEY_CODE = 229;
  static readonly #DEFAULT_FONT_SIZE = 16;
  static readonly #DEFAULT_LINE_HEIGHT = 1.2;

  /** Keys that end the typing. After the others people go on, here or in another field. */
  static readonly #LAST_KEYS: ReadonlySet<TextInputEnterKeyHint | undefined> = new Set([
    "done",
    "go",
    "search",
  ]);

  static readonly #LITERAL_TYPES: ReadonlySet<string | undefined> = new Set([
    "email",
    "password",
    "url",
  ]);

  constructor(initialValue = "") {
    super({ latestValue: initialValue });
  }

  static resolveWebInputType(
    secureTextEntry: boolean | undefined,
    inputType: "text" | "email" | "password" | "search" | "tel" | "url" | "number" | undefined,
  ): string {
    return secureTextEntry === true ? "password" : (inputType ?? "text");
  }

  static resolveWebAutoCorrect(autoCorrect: boolean | undefined): "on" | "off" | undefined {
    if (autoCorrect === undefined) {
      return undefined;
    }
    return autoCorrect ? "on" : "off";
  }

  static resolveSubmitHint(inputType: string | undefined): TextInputEnterKeyHint {
    return inputType === "search" ? "search" : "enter";
  }

  static closesKeyboard(enterKeyHint: TextInputEnterKeyHint | undefined): boolean {
    return TextInputPrimitiveModel.#LAST_KEYS.has(enterKeyHint);
  }

  static isLiteralInput(
    secureTextEntry: boolean | undefined,
    inputType: string | undefined,
  ): boolean {
    return secureTextEntry === true || TextInputPrimitiveModel.#LITERAL_TYPES.has(inputType);
  }

  /** Browsers also know what a text is for, such as `shipping street-address`. */
  static resolveNativeAutoComplete(autoComplete: string | undefined): string | undefined {
    const name = autoComplete?.replace(/\s+webauthn\s*$/u, "").match(/\S+(?=\s*$)/u)?.[0];
    return name === "on" ? undefined : name;
  }

  static resolveNativeKeyboardType(
    inputType: "text" | "email" | "password" | "search" | "tel" | "url" | "number" | undefined,
    inputMode:
      | "none"
      | "text"
      | "tel"
      | "url"
      | "email"
      | "numeric"
      | "decimal"
      | "search"
      | undefined,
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

  static resolveNativeRowsHeight(rows: number, style: Readonly<Record<string, unknown>>): number {
    const read = (...keys: readonly string[]): number | undefined =>
      keys.map((key) => style[key]).find((value) => typeof value === "number");
    const { paddingTop, paddingBottom, borderTopWidth, borderBottomWidth } = {
      paddingTop: read("paddingTop", "paddingVertical", "padding"),
      paddingBottom: read("paddingBottom", "paddingVertical", "padding"),
      borderTopWidth: read("borderTopWidth", "borderWidth"),
      borderBottomWidth: read("borderBottomWidth", "borderWidth"),
    };
    const fontSize = read("fontSize") ?? TextInputPrimitiveModel.#DEFAULT_FONT_SIZE;
    const lineHeight =
      read("lineHeight") ?? Math.ceil(fontSize * TextInputPrimitiveModel.#DEFAULT_LINE_HEIGHT);
    return (
      rows * lineHeight +
      (paddingTop ?? 0) +
      (paddingBottom ?? 0) +
      (borderTopWidth ?? 0) +
      (borderBottomWidth ?? 0)
    );
  }

  static resolveNativeReturnKeyType(
    inputType: "text" | "email" | "password" | "search" | "tel" | "url" | "number" | undefined,
    multiline: boolean | undefined,
    enterKeyHint?: TextInputEnterKeyHint,
  ): string {
    if (enterKeyHint !== undefined) {
      return enterKeyHint === "enter" ? "default" : enterKeyHint;
    }
    if (multiline === true) {
      return "default";
    }
    return inputType === "search" ? "search" : "done";
  }

  static resolveNativeSubmitBehavior(
    multiline: boolean | undefined,
    enterKeyHint: TextInputEnterKeyHint | undefined,
  ): "newline" | "submit" | "blurAndSubmit" {
    if (multiline === true && (enterKeyHint ?? "enter") === "enter") {
      return "newline";
    }
    return enterKeyHint === undefined || TextInputPrimitiveModel.closesKeyboard(enterKeyHint)
      ? "blurAndSubmit"
      : "submit";
  }

  /** Whether a key press is Enter and not the one that confirms what an input method suggests. */
  static isEnter(event: {
    readonly key: string;
    readonly isComposing: boolean;
    readonly keyCode: number;
  }): boolean {
    return (
      event.key === "Enter" &&
      !event.isComposing &&
      event.keyCode !== TextInputPrimitiveModel.IME_PROCESS_KEY_CODE
    );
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
    return (
      TextInputPrimitiveModel.isEnter(params) &&
      params.multiline !== true &&
      !params.defaultPrevented &&
      params.disabled !== true &&
      params.readOnly !== true
    );
  }

  static createNativeKeyEvent(
    key: string,
    onPreventDefault: () => void = TextInputPrimitiveModel.#noop,
  ): TextInputKeyEvent {
    return {
      key,
      code: key,
      shiftKey: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      preventDefault: onPreventDefault,
      stopPropagation: TextInputPrimitiveModel.#noop,
    };
  }

  static #noop(): void {
    // No-op for synthetic key event preventDefault/stopPropagation on React Native.
  }

  setLatestValue(latestValue: string): void {
    this.syncStateSilent((prev) => (prev.latestValue === latestValue ? prev : { latestValue }));
  }
}
