import type { FloatingPlacement } from "./floating_placement.js";

export interface FloatingPositionResult {
  readonly x: number;
  readonly y: number;
  readonly placement: FloatingPlacement;
  readonly side: "top" | "bottom" | "left" | "right";
  readonly align: "start" | "center" | "end";
  readonly flipped: boolean;
  readonly shifted: boolean;
  readonly arrowX: number | null;
  readonly arrowY: number | null;
  readonly availableWidth: number;
  readonly availableHeight: number;
  readonly anchorWidth: number;
  readonly transformOrigin: string;
}
