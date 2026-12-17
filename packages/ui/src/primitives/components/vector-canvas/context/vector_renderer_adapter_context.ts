import { createContext } from "react";

import type { VectorRendererAdapter } from "../types/vector_renderer_adapter.js";

export const VectorRendererAdapterContext = createContext<VectorRendererAdapter | null>(null);
