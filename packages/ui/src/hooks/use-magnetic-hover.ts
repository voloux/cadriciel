import { useCallback, useMemo, useState } from "react";

interface MagneticBoundingRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

interface MagneticPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget?:
    | { readonly getBoundingClientRect?: () => MagneticBoundingRect }
    | undefined;
}

interface MagneticOffset {
  readonly x: number;
  readonly y: number;
}

const MAGNETIC_MAX_MULTIPLIER = 5;
const ZERO_OFFSET: MagneticOffset = { x: 0, y: 0 };

function clampOffset(value: number, maxOffset: number): number {
  const clamped = Math.max(-maxOffset, Math.min(maxOffset, value));
  return clamped === 0 ? 0 : clamped;
}

export function useMagneticHover(
  magnetism: number,
  disabled: boolean,
  reducedMotion: boolean,
): {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly onPointerMove: (event: MagneticPointerEvent) => void;
  readonly onPointerLeave: () => void;
} {
  const [offset, setOffset] = useState<MagneticOffset>(ZERO_OFFSET);
  const active = magnetism > 0 && !disabled && !reducedMotion;

  const onPointerMove = useCallback(
    (event: MagneticPointerEvent): void => {
      if (!active) {
        return;
      }

      const rect = event.currentTarget?.getBoundingClientRect?.();
      if (rect === undefined || rect.width <= 0 || rect.height <= 0) {
        return;
      }

      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const normalizedX = (event.clientX - centerX) / (rect.width / 2);
      const normalizedY = (event.clientY - centerY) / (rect.height / 2);
      const maxOffset = magnetism * MAGNETIC_MAX_MULTIPLIER;

      const nextX = clampOffset(normalizedX * maxOffset, maxOffset);
      const nextY = clampOffset(normalizedY * maxOffset, maxOffset);

      setOffset((current) =>
        current.x === nextX && current.y === nextY ? current : { x: nextX, y: nextY },
      );
    },
    [active, magnetism],
  );

  const onPointerLeave = useCallback((): void => {
    setOffset((current) => (current.x === 0 && current.y === 0 ? current : ZERO_OFFSET));
  }, []);

  const offsetX = active ? offset.x : 0;
  const offsetY = active ? offset.y : 0;

  return useMemo(
    () => ({ offsetX, offsetY, onPointerMove, onPointerLeave }),
    [offsetX, offsetY, onPointerMove, onPointerLeave],
  );
}
