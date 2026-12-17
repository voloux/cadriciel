import { useCallback, useMemo } from "react";

import type { SlidingIndicatorOptions } from "../../types/sliding_indicator_options.js";
import type { SlidingIndicatorResult } from "../../types/sliding_indicator_result.js";

export function useSlidingIndicator(_options: SlidingIndicatorOptions): SlidingIndicatorResult {
  const measure = useCallback((): void => undefined, []);

  return useMemo<SlidingIndicatorResult>(
    () => ({ ready: false, rect: null, indicatorStyle: {}, measure }),
    [measure],
  );
}
