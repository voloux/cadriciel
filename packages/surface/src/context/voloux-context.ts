import { createContext } from "react";

import type { VolouxContextValue } from "../types/voloux-context-value.js";

export const VolouxContext = createContext<VolouxContextValue | null>(null);
