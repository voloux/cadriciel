import { BaseModel } from "@voloux/ui/core";

import type { TextInputKeyEvent } from "../types/text_input_key_event.js";
import type { TextInputPrimitiveState } from "../types/text_input_primitive_state.js";

export class TextInputPrimitiveModel extends BaseModel<TextInputPrimitiveState> {
  static readonly IME_PROCESS_KEY_CODE = 229;
  static readonly #DEFAULT_FONT_SIZE = 16;
  static readonly #DEFAULT_LINE_HEIGHT = 1.2;

  constructor(initialValue = "") {
    super({ latestValue: initialValue });
  }

  static resolveWebInputType(
    secureTextEntry: boolean | undefined,
    inputType: "text" | "email" | "password" | "search" | "tel" | "url" | "number" | undefined,
  ): string {
    return secureTextEntry === true ? "password" : (inputType ?? "text");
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
  ): string {
    if (multiline === true) {
      return "default";
    }
    if (inputType === "search") {
      return "search";
    }
    return "done";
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
      params.key === "Enter" &&
      params.multiline !== true &&
      !params.defaultPrevented &&
      !params.isComposing &&
      params.keyCode !== TextInputPrimitiveModel.IME_PROCESS_KEY_CODE &&
      params.disabled !== true &&
      params.readOnly !== true
    );
  }

  static createNativeKeyEvent(key: string): TextInputKeyEvent {
    return {
      key,
      code: key,
      shiftKey: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      preventDefault: TextInputPrimitiveModel.#noop,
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
