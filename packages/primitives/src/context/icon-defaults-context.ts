import { createContext } from "react";

import type { IconDefaults } from "../types/icon-defaults.js";

export const IconDefaultsContext = createContext<IconDefaults | null>(null);
