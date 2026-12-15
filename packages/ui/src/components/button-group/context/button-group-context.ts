import { createContext } from "react";

import type { ButtonGroupContextValue } from "../types/button-group-context-value.js";

export const ButtonGroupContext = createContext<ButtonGroupContextValue | null>(null);
