import { createContext } from "react";

import type { TooltipGroupController } from "@voloux/ui/core";

export const TooltipGroupContext = createContext<TooltipGroupController | null>(null);
