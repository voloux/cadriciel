import { createContext } from "react";

import type { IconAdapter } from "../types/icon_adapter.js";

export const IconAdapterContext = createContext<IconAdapter | null>(null);
