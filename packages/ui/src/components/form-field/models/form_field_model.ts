import { BaseModel } from "@voloux/ui/core";

import type { FormFieldContextValue } from "../types/form_field_context_value.js";
import type { FormFieldSyncOptions } from "../types/form_field_sync_options.js";
import type { FormFieldViewState } from "../types/form_field_view_state.js";

export class FormFieldModel extends BaseModel<FormFieldViewState> {
  constructor(initialOptions: FormFieldSyncOptions) {
    super(FormFieldModel.#buildState(initialOptions));
  }

  static resolveCounterTone(
    characterCount: number,
    maxCharacters: number | undefined,
  ): "muted" | "warning" | "danger" {
    if (maxCharacters === undefined || maxCharacters <= 0) {
      return "muted";
    }
    const ratio = characterCount / maxCharacters;
    if (ratio >= 1) {
      return "danger";
    }
    if (ratio >= 0.85) {
      return "warning";
    }
    return "muted";
  }

  static #buildState(options: FormFieldSyncOptions): FormFieldViewState {
    const hasLabel = options.label !== undefined && options.label.length > 0;
    const hasHint = options.hint !== undefined && options.hint.length > 0;
    const hasError = options.error !== undefined && options.error.length > 0;
    const hasCounter = options.characterCount !== undefined || options.maxCharacters !== undefined;
    const labelId = hasLabel ? `${options.fieldId}-label` : undefined;
    const hintId = hasHint ? `${options.fieldId}-hint` : undefined;
    const errorId = hasError ? `${options.fieldId}-error` : undefined;
    const ids: string[] = [];
    if (errorId !== undefined) {
      ids.push(errorId);
    }
    if (hintId !== undefined) {
      ids.push(hintId);
    }

    return {
      fieldId: options.fieldId,
      hasLabel,
      hasHint,
      hasError,
      hasCounter,
      required: options.required === true,
      disabled: options.disabled === true,
      characterCount: options.characterCount ?? 0,
      maxCharacters: options.maxCharacters,
      labelId,
      hintId,
      errorId,
      describedBy: ids.length > 0 ? ids.join(" ") : undefined,
    };
  }

  syncExternal(options: FormFieldSyncOptions): void {
    const next = FormFieldModel.#buildState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.fieldId === next.fieldId &&
        prev.hasLabel === next.hasLabel &&
        prev.hasHint === next.hasHint &&
        prev.hasError === next.hasError &&
        prev.hasCounter === next.hasCounter &&
        prev.required === next.required &&
        prev.disabled === next.disabled &&
        prev.characterCount === next.characterCount &&
        prev.maxCharacters === next.maxCharacters &&
        prev.labelId === next.labelId &&
        prev.hintId === next.hintId &&
        prev.errorId === next.errorId &&
        prev.describedBy === next.describedBy
      ) {
        return prev;
      }
      return next;
    });
  }

  buildContextValue(): FormFieldContextValue {
    const state = this.getState();
    return {
      fieldId: state.fieldId,
      labelId: state.labelId,
      hintId: state.hintId,
      errorId: state.errorId,
      describedBy: state.describedBy,
      invalid: state.hasError,
      required: state.required,
      disabled: state.disabled,
      notifyBlur: () => undefined,
      notifyChange: () => undefined,
      notifySubmit: () => undefined,
    };
  }

  formatCounterText(): string {
    const state = this.getState();
    return state.maxCharacters !== undefined
      ? `${String(state.characterCount)}/${String(state.maxCharacters)}`
      : String(state.characterCount);
  }
}
