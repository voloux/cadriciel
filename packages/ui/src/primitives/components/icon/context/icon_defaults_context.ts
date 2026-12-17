import { createContext } from "react";

import type { IconDefaults } from "../types/icon_defaults.js";

export const IconDefaultsContext = createContext<IconDefaults | null>(null);
