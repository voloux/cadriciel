import type { RefObject } from "react";

import type { BoxProps } from "@voloux/ui/primitives";

import type { FormFieldActions } from "./form_field_actions.js";
import type { FormFieldValidityState } from "./form_field_validity_state.js";

export interface FormFieldValidationResult {
  readonly actions: FormFieldActions;
  /** Counted from `text` unless the app gives the number. */
  readonly characterCount: number | undefined;
  readonly hasScrubHandler: boolean;
  /** The message to show: the one of the app, or else the one of the last check. */
  readonly error: string | undefined;
  readonly validity: FormFieldValidityState;
  /** The box around the whole field, and what it has to listen to. */
  readonly groupRef: RefObject<unknown>;
  readonly groupHandlers: Required<Pick<BoxProps, "onBlur" | "onFocus" | "onMouseDown">>;
}
