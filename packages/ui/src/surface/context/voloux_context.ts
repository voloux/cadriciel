import { createContext } from "react";

import type { VolouxContextValue } from "../types/voloux_context_value.js";

export const VolouxContext = createContext<VolouxContextValue | null>(null);
