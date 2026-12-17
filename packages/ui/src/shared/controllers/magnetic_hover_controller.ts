import type { MagneticOffset } from "../types/magnetic_offset.js";
import type { MagneticPointerEvent } from "../types/magnetic_pointer_event.js";

export class MagneticHoverController {
  static readonly MAX_MULTIPLIER = 5;
  static readonly ZERO_OFFSET: MagneticOffset = { x: 0, y: 0 };

  static isActive(magnetism: number, disabled: boolean, reducedMotion: boolean): boolean {
    return magnetism > 0 && !disabled && !reducedMotion;
  }

  static computeOffset(event: MagneticPointerEvent, magnetism: number): MagneticOffset | null {
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect === undefined || rect.width <= 0 || rect.height <= 0) {
      return null;
    }

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const normalizedX = (event.clientX - centerX) / (rect.width / 2);
    const normalizedY = (event.clientY - centerY) / (rect.height / 2);
    const maxOffset = magnetism * MagneticHoverController.MAX_MULTIPLIER;

    return {
      x: MagneticHoverController.#clampOffset(normalizedX * maxOffset, maxOffset),
      y: MagneticHoverController.#clampOffset(normalizedY * maxOffset, maxOffset),
    };
  }

  static #clampOffset(value: number, maxOffset: number): number {
    const clamped = Math.max(-maxOffset, Math.min(maxOffset, value));
    return clamped === 0 ? 0 : clamped;
  }

  isActive(magnetism: number, disabled: boolean, reducedMotion: boolean): boolean {
    return MagneticHoverController.isActive(magnetism, disabled, reducedMotion);
  }

  computeOffset(event: MagneticPointerEvent, magnetism: number): MagneticOffset | null {
    return MagneticHoverController.computeOffset(event, magnetism);
  }
}
