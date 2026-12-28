import { createContext } from "react";

import { SCREEN_FLOW } from "../constants/screen_flow.js";

import type { NativeFlow } from "../types/native_flow.js";

/**
 * How the nearest native container places its content. Text in a row wraps to the room that is
 * left, as it does on the web, instead of pushing its neighbors out, and items only grow in a
 * container that has a size of its own.
 */
export const NativeFlowContext = createContext<NativeFlow>(SCREEN_FLOW);
