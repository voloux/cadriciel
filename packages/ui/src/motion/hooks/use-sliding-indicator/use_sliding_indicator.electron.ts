import { useSlidingIndicator as useWebSlidingIndicator } from "./use_sliding_indicator.web.js";

import type { SlidingIndicatorOptions } from "../../types/sliding_indicator_options.js";
import type { SlidingIndicatorResult } from "../../types/sliding_indicator_result.js";

export function useSlidingIndicator(options: SlidingIndicatorOptions): SlidingIndicatorResult {
  return useWebSlidingIndicator(options);
}
