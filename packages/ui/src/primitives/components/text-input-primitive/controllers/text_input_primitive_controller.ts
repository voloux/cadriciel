import { BaseController, WebStyleNormalizer } from "@voloux/ui/core";

import { TextInputPrimitiveModel } from "../models/text_input_primitive_model.js";

import type { CSSProperties } from "react";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { TextInputKeyEvent } from "../types/text_input_key_event.js";
import type { TextInputPrimitiveProps } from "../types/text_input_primitive_props.js";
import type { TextInputPrimitiveState } from "../types/text_input_primitive_state.js";

export class TextInputPrimitiveController extends BaseController<
  TextInputPrimitiveState,
  TextInputPrimitiveModel
> {
  static readonly IME_PROCESS_KEY_CODE = TextInputPrimitiveModel.IME_PROCESS_KEY_CODE;

  constructor(initialValue = "") {
    super(new TextInputPrimitiveModel(initialValue));
  }

  static resolveWebStyle(style: PrimitiveStyle | undefined): CSSProperties | undefined {
    return style !== undefined ? WebStyleNormalizer.normalize(style) : undefined;
  }

  static resolveWebInputType(
    secureTextEntry: boolean | undefined,
    inputType: TextInputPrimitiveProps["inputType"],
  ): string {
    return TextInputPrimitiveModel.resolveWebInputType(secureTextEntry, inputType);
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
  ): string {
    return TextInputPrimitiveModel.resolveNativeReturnKeyType(inputType, multiline);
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

  static createNativeKeyEvent(key: string): TextInputKeyEvent {
    return TextInputPrimitiveModel.createNativeKeyEvent(key);
  }

  setLatestValue(nextValue: string): void {
    this.model.setLatestValue(nextValue);
  }

  getSubmitValue(controlledValue: string | undefined): string {
    return controlledValue ?? this.model.getState().latestValue;
  }
}
