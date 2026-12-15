import { createContext } from "react";

import type { VectorRendererAdapter } from "../types/vector-renderer-adapter.js";

export const VectorRendererAdapterContext = createContext<VectorRendererAdapter | null>(null);
