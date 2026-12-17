import { useViewport as useWebViewport } from "./use_viewport.web.js";

import type { ViewportSize } from "../../types/viewport_size.js";

export function useViewport(): ViewportSize {
  return useWebViewport();
}
