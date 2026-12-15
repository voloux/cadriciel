import { createContext } from "react";

import type { FormFieldContextValue } from "../types/form-field-context-value.js";

export const FormFieldContext = createContext<FormFieldContextValue | undefined>(undefined);
