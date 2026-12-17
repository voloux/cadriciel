import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { PressRippleController } from "../../shared/controllers/press_ripple_controller.js";

import type { PressRippleItem } from "../../shared/types/press_ripple_item.js";
import type { PressRippleResult } from "../../shared/types/press_ripple_result.js";
import type { RippleTriggerEvent } from "../../shared/types/ripple_trigger_event.js";

export function usePressRipple(enabled: boolean, reducedMotion: boolean): PressRippleResult {
  const [ripples, setRipples] = useState<readonly PressRippleItem[]>(
    PressRippleController.EMPTY_RIPPLES,
  );
  const controllerRef = useRef<PressRippleController | null>(null);

  const getController = useCallback((): PressRippleController => {
    controllerRef.current ??= new PressRippleController();
    return controllerRef.current;
  }, []);

  useEffect(
    () => (): void => {
      controllerRef.current?.dispose();
    },
    [],
  );

  const triggerRipple = useCallback(
    (event?: RippleTriggerEvent): void => {
      if (!enabled || reducedMotion) {
        return;
      }

      getController().trigger(
        event,
        (item) => {
          setRipples((prev) => PressRippleController.appendRipple(prev, item));
        },
        (id) => {
          setRipples((prev) => PressRippleController.removeRipple(prev, id));
        },
      );
    },
    [enabled, getController, reducedMotion],
  );

  const activeRipples = enabled && !reducedMotion ? ripples : PressRippleController.EMPTY_RIPPLES;

  return useMemo(() => ({ ripples: activeRipples, triggerRipple }), [activeRipples, triggerRipple]);
}
