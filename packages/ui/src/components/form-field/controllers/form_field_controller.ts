import { BaseController } from "@voloux/ui/core";

import { FormFieldModel } from "../models/form_field_model.js";

import type { FormFieldContextValue } from "../types/form_field_context_value.js";
import type { FormFieldSyncOptions } from "../types/form_field_sync_options.js";
import type { FormFieldViewState } from "../types/form_field_view_state.js";

export class FormFieldController extends BaseController<FormFieldViewState, FormFieldModel> {
  constructor(initialOptionsOrModel: FormFieldSyncOptions | FormFieldModel) {
    super(
      initialOptionsOrModel instanceof FormFieldModel
        ? initialOptionsOrModel
        : new FormFieldModel(initialOptionsOrModel),
    );
  }

  static resolveCounterColor(
    characterCount: number,
    maxCharacters: number | undefined,
    mutedColor: string,
    warningColor: string,
    dangerColor: string,
  ): string {
    const tone = FormFieldModel.resolveCounterTone(characterCount, maxCharacters);
    if (tone === "danger") {
      return dangerColor;
    }
    if (tone === "warning") {
      return warningColor;
    }
    return mutedColor;
  }

  syncOptions(options: FormFieldSyncOptions): void {
    this.model.syncExternal(options);
  }

  buildContextValue(): FormFieldContextValue {
    return this.model.buildContextValue();
  }

  formatCounterText(): string {
    return this.model.formatCounterText();
  }
}
