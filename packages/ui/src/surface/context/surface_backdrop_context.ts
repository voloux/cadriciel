import { createContext } from "react";

/**
 * Opaque color of the nearest surface around an element, or `null` directly on the page canvas.
 * Controls use it to stay distinguishable from the surface they sit on.
 */
export const SurfaceBackdropContext = createContext<string | null>(null);
