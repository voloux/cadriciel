import { createContext } from "react";

import type { MotionConfigContextValue } from "../types/motion_config_context_value.js";

export const MotionConfigContext = createContext<MotionConfigContextValue | null>(null);
