import { createContext } from "react";

import type { ButtonGroupContextValue } from "../types/button_group_context_value.js";

export const ButtonGroupContext = createContext<ButtonGroupContextValue | null>(null);
