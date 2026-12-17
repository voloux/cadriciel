import { createContext } from "react";

import type { FormFieldContextValue } from "../types/form_field_context_value.js";

export const FormFieldContext = createContext<FormFieldContextValue | undefined>(undefined);
