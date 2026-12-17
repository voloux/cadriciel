import { createContext } from "react";

import type { ElectronAdapter } from "../types/electron_adapter.js";

export const ElectronAdapterContext = createContext<ElectronAdapter | null>(null);
