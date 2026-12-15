import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { PressRippleItem } from "../types/press-ripple-item.js";

interface RippleBoundingRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

interface RippleTriggerEvent {
  readonly clientX?: number | undefined;
  readonly clientY?: number | undefined;
  readonly currentTarget?:
    | { readonly getBoundingClientRect?: () => RippleBoundingRect }
    | undefined;
}

const MAX_CONCURRENT_RIPPLES = 3;
const RIPPLE_DURATION_MS = 500;
const FALLBACK_RIPPLE_SIZE = 48;
const EMPTY_RIPPLES: readonly PressRippleItem[] = [];

export function usePressRipple(
  enabled: boolean,
  reducedMotion: boolean,
): {
  readonly ripples: readonly PressRippleItem[];
  readonly triggerRipple: (event?: RippleTriggerEvent) => void;
} {
  const [ripples, setRipples] = useState<readonly PressRippleItem[]>(EMPTY_RIPPLES);
  const nextIdRef = useRef(0);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(
    () => (): void => {
      for (const timer of timersRef.current.values()) {
        clearTimeout(timer);
      }
      timersRef.current.clear();
    },
    [],
  );

  const triggerRipple = useCallback(
    (event?: RippleTriggerEvent): void => {
      if (!enabled || reducedMotion) {
        return;
      }

      const rect = event?.currentTarget?.getBoundingClientRect?.();
      let x = FALLBACK_RIPPLE_SIZE / 2;
      let y = FALLBACK_RIPPLE_SIZE / 2;
      let size = FALLBACK_RIPPLE_SIZE;
      let centered = true;

      if (rect !== undefined) {
        const clientX = event?.clientX;
        const clientY = event?.clientY;
        x = clientX !== undefined ? clientX - rect.left : rect.width / 2;
        y = clientY !== undefined ? clientY - rect.top : rect.height / 2;
        const maxDimension = Math.max(rect.width, rect.height);
        size = maxDimension > 0 ? maxDimension * 2 : FALLBACK_RIPPLE_SIZE;
        centered = clientX === undefined || clientY === undefined;
      }

      nextIdRef.current += 1;
      const id = nextIdRef.current;
      const item: PressRippleItem = { id, x, y, size, centered };

      setRipples((prev) => [...prev.slice(-(MAX_CONCURRENT_RIPPLES - 1)), item]);

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setRipples((prev) => prev.filter((entry) => entry.id !== id));
      }, RIPPLE_DURATION_MS);
      timersRef.current.set(id, timer);
    },
    [enabled, reducedMotion],
  );

  const activeRipples = enabled && !reducedMotion ? ripples : EMPTY_RIPPLES;

  return useMemo(() => ({ ripples: activeRipples, triggerRipple }), [activeRipples, triggerRipple]);
}
