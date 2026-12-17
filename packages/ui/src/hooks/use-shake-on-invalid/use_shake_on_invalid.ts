import { useEffect, useState } from "react";

import { ShakeOnInvalidController } from "../../shared/controllers/shake_on_invalid_controller.js";

import type { ShakeOnInvalidState } from "../../shared/types/shake_on_invalid_state.js";

export function useShakeOnInvalid(
  invalid: boolean,
  reducedMotion: boolean,
  durationScale = 1,
): string | undefined {
  const [state, setState] = useState<ShakeOnInvalidState>({ prevInvalid: invalid, shaking: false });

  if (state.prevInvalid !== invalid) {
    setState({
      prevInvalid: invalid,
      shaking: ShakeOnInvalidController.shouldTriggerShake(
        state.prevInvalid,
        invalid,
        reducedMotion,
        durationScale,
      ),
    });
  }

  useEffect(() => {
    if (!state.shaking) {
      return undefined;
    }

    const clearMs = ShakeOnInvalidController.resolveClearDelayMs(durationScale);
    const timer = setTimeout(() => {
      setState((current) => (current.shaking ? { ...current, shaking: false } : current));
    }, clearMs);

    return (): void => {
      clearTimeout(timer);
    };
  }, [durationScale, state.shaking]);

  return ShakeOnInvalidController.resolveAnimation(state.shaking, reducedMotion, durationScale);
}
