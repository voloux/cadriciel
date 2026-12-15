import { createContext } from "react";

import type { MotionConfigContextValue } from "../types/motion-config-context-value.js";

export const MotionConfigContext = createContext<MotionConfigContextValue | null>(null);
