import { createContext } from "react";

import type { NativeViewport } from "../types/native_viewport.js";

/** The size of the window, which React Native needs for CSS lengths such as `100vw` and `50vh`. */
export const NativeViewportContext = createContext<NativeViewport | null>(null);
