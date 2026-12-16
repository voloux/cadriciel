import { createContext } from "react";

/**
 * Stacking layer (z-index) of the nearest enclosing portaled overlay, or `0` outside of one. A
 * portal rendered inside another overlay uses it to stack above that overlay.
 */
export const PortalLayerContext = createContext(0);
