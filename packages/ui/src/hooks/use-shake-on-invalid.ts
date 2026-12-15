import { useEffect, useState } from "react";

interface ShakeState {
  readonly prevInvalid: boolean;
  readonly shaking: boolean;
}

const BASE_SHAKE_MS = 320;
const BASE_CLEAR_MS = 340;

export function useShakeOnInvalid(
  invalid: boolean,
  reducedMotion: boolean,
  durationScale = 1,
): string | undefined {
  const [state, setState] = useState<ShakeState>({ prevInvalid: invalid, shaking: false });
  const scale = Math.max(0, durationScale);

  if (state.prevInvalid !== invalid) {
    setState({
      prevInvalid: invalid,
      shaking: !state.prevInvalid && invalid && !reducedMotion && scale > 0,
    });
  }

  useEffect(() => {
    if (!state.shaking) {
      return undefined;
    }

    const clearMs = Math.max(50, Math.round(BASE_CLEAR_MS * scale));
    const timer = setTimeout(() => {
      setState((current) => (current.shaking ? { ...current, shaking: false } : current));
    }, clearMs);

    return (): void => {
      clearTimeout(timer);
    };
  }, [scale, state.shaking]);

  if (!state.shaking || reducedMotion || scale <= 0) {
    return undefined;
  }

  const animMs = Math.max(50, Math.round(BASE_SHAKE_MS * scale));
  return `vx-shake ${String(animMs)}ms var(--vx-motion-ease-standard, ease-in-out)`;
}
