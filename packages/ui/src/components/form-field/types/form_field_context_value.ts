import type { FormFieldValidityState } from "./form_field_validity_state.js";

export interface FormFieldContextValue {
  readonly fieldId: string;
  readonly labelId: string | undefined;
  readonly hintId?: string | undefined;
  readonly errorId?: string | undefined;
  readonly describedBy: string | undefined;
  readonly error?: string | undefined;
  readonly invalid: boolean;
  readonly required: boolean;
  readonly disabled: boolean;
  readonly validity?: FormFieldValidityState | undefined;
  readonly notifyBlur: (value?: unknown, nativeValidity?: unknown) => void;
  readonly notifyChange: (value?: unknown, nativeValidity?: unknown) => void;
  readonly notifySubmit: (value?: unknown) => void;
  readonly registerScrubHandler?:
    | ((
        handler:
          | ((
              deltaPx: number,
              multipliers: { readonly shift: boolean; readonly alt: boolean },
            ) => void)
          | null,
      ) => void)
    | undefined;
  readonly triggerScrubDelta?:
    | ((deltaPx: number, multipliers: { readonly shift: boolean; readonly alt: boolean }) => void)
    | undefined;
  readonly hasScrubHandler?: boolean | undefined;
}
