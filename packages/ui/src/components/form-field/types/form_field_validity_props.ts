import type { ReactNode } from "react";

import type { FormFieldValidityState } from "./form_field_validity_state.js";

export interface FormFieldValidityProps {
  readonly children: (validity: FormFieldValidityState) => ReactNode;
}
