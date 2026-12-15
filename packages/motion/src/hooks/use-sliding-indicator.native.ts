import { useCallback, useMemo } from "react";

import type { SlidingIndicatorOptions } from "../types/sliding-indicator-options.js";
import type { SlidingIndicatorResult } from "../types/sliding-indicator-result.js";

export function useSlidingIndicator(_options: SlidingIndicatorOptions): SlidingIndicatorResult {
  const measure = useCallback((): void => undefined, []);

  return useMemo<SlidingIndicatorResult>(
    () => ({ ready: false, rect: null, indicatorStyle: {}, measure }),
    [measure],
  );
}
