import type { FloatingPlacement } from "./floating-placement.js";

export interface FloatingPositionResult {
  readonly x: number;
  readonly y: number;
  readonly placement: FloatingPlacement;
  readonly flipped: boolean;
  readonly shifted: boolean;
  readonly arrowX: number | null;
  readonly arrowY: number | null;
}
