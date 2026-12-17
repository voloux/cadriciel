import { useCallback, useEffect, useMemo } from "react";

import { FocusVisibleModalityController } from "../../shared/controllers/focus_visible_modality_controller.js";

import type { FocusRingVisibility } from "../../shared/types/focus_ring_visibility.js";
import type { FocusVisibleModalityResult } from "../../shared/types/focus_visible_modality_result.js";

export function useFocusVisibleModality(
  visibility: FocusRingVisibility,
): FocusVisibleModalityResult {
  useEffect(() => FocusVisibleModalityController.attach(), []);

  const shouldShowFocusRing = useCallback(
    (): boolean => FocusVisibleModalityController.shouldShowFocusRing(visibility),
    [visibility],
  );

  return useMemo(() => ({ shouldShowFocusRing }), [shouldShowFocusRing]);
}
