import type { CartesianPoint } from "@voloux/ui/core";

import type { SignatureStroke } from "./signature_stroke.js";

export interface SignaturePadState {
  readonly strokes: readonly SignatureStroke[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly activePoints: readonly CartesianPoint[];
  readonly activePressure: number | null;
  readonly drawing: boolean;
  readonly width: number;
  readonly height: number;
  readonly minStrokeWidth: number;
  readonly maxStrokeWidth: number;
  readonly disabled: boolean;
  readonly invalid: boolean;
}
