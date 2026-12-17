import { useCallback, useMemo, useState } from "react";

import { MagneticHoverController } from "../../shared/controllers/magnetic_hover_controller.js";

import type { MagneticHoverResult } from "../../shared/types/magnetic_hover_result.js";
import type { MagneticOffset } from "../../shared/types/magnetic_offset.js";
import type { MagneticPointerEvent } from "../../shared/types/magnetic_pointer_event.js";

export function useMagneticHover(
  magnetism: number,
  disabled: boolean,
  reducedMotion: boolean,
): MagneticHoverResult {
  const [offset, setOffset] = useState<MagneticOffset>(MagneticHoverController.ZERO_OFFSET);
  const active = MagneticHoverController.isActive(magnetism, disabled, reducedMotion);

  const onPointerMove = useCallback(
    (event: MagneticPointerEvent): void => {
      if (!active) {
        return;
      }

      const next = MagneticHoverController.computeOffset(event, magnetism);
      if (next === null) {
        return;
      }

      setOffset((current) => (current.x === next.x && current.y === next.y ? current : next));
    },
    [active, magnetism],
  );

  const onPointerLeave = useCallback((): void => {
    setOffset((current) =>
      current.x === 0 && current.y === 0 ? current : MagneticHoverController.ZERO_OFFSET,
    );
  }, []);

  const offsetX = active ? offset.x : 0;
  const offsetY = active ? offset.y : 0;

  return useMemo(
    () => ({ offsetX, offsetY, onPointerMove, onPointerLeave }),
    [offsetX, offsetY, onPointerMove, onPointerLeave],
  );
}
