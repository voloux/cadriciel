import type { FormFieldScrubHandler } from "./form_field_scrub_handler.js";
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
  /** The control lost the focus. The field waits a moment, the focus may only have moved on in it. */
  readonly notifyBlur: (value?: unknown, nativeValidity?: unknown) => void;
  /** The visitor changed the value. */
  readonly notifyChange: (value?: unknown, nativeValidity?: unknown) => void;
  readonly notifySubmit: (value?: unknown) => void;
  /**
   * The control shows this value now. It is unfinished while the visitor is still entering it, for
   * example while a text input has the focus.
   */
  readonly registerValue?: ((value: unknown, isUnfinished?: boolean) => void) | undefined;
  readonly registerScrubHandler?: ((handler: FormFieldScrubHandler | null) => void) | undefined;
  readonly triggerScrubDelta?: FormFieldScrubHandler | undefined;
  readonly hasScrubHandler?: boolean | undefined;
}
