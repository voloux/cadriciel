import { createContext } from "react";

import type { NativeOverlayController } from "../controllers/native_overlay_controller.js";

/** The overlays of the app on React Native, `null` outside of a `VolouxProvider`. */
export const NativeOverlayContext = createContext<NativeOverlayController | null>(null);
