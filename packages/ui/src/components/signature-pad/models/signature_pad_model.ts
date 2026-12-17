import { BaseModel, StrokeSmoother } from "@voloux/ui/core";

import type { CartesianPoint } from "@voloux/ui/core";

import type { SignaturePadState } from "../types/signature_pad_state.js";
import type { SignaturePadSyncOptions } from "../types/signature_pad_sync_options.js";
import type { SignatureStroke } from "../types/signature_stroke.js";
import type { SignatureVectorPath } from "../types/signature_vector_path.js";

export class SignaturePadModel extends BaseModel<SignaturePadState> {
  constructor(width = 400, height = 180, minStrokeWidth = 1.5, maxStrokeWidth = 4.5) {
    super({
      strokes: [],
      canUndo: false,
      canRedo: false,
      activePoints: [],
      activePressure: null,
      drawing: false,
      width: Math.max(160, Math.floor(width)),
      height: Math.max(80, Math.floor(height)),
      minStrokeWidth,
      maxStrokeWidth,
      disabled: false,
      invalid: false,
    });
  }

  static buildVectorPaths(options: {
    readonly strokes: readonly SignatureStroke[];
    readonly activePoints: readonly CartesianPoint[];
    readonly activePressure: number | null;
    readonly drawing: boolean;
    readonly width: number;
    readonly height: number;
    readonly minStrokeWidth: number;
    readonly maxStrokeWidth: number;
    readonly showBaseline: boolean;
    readonly strokeColor: string;
    readonly baselineActiveColor: string;
    readonly baselineRestColor: string;
  }): readonly SignatureVectorPath[] {
    const commands: SignatureVectorPath[] = [];
    const baselineY = Math.round(options.height * 0.78);

    if (options.showBaseline) {
      commands.push({
        d: `M 20 ${String(baselineY)} L ${String(options.width - 20)} ${String(baselineY)}`,
        stroke: options.drawing ? options.baselineActiveColor : options.baselineRestColor,
        strokeWidth: options.drawing ? 1.5 : 1,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        opacity: options.drawing ? 0.95 : 0.7,
      });
    }

    for (const stroke of options.strokes) {
      commands.push({
        d: stroke.d,
        stroke: options.strokeColor,
        strokeWidth: stroke.strokeWidth,
        strokeLinecap: "round",
        strokeLinejoin: "round",
      });
    }

    if (options.activePoints.length > 0) {
      const activePath = StrokeSmoother.smoothBezierStroke(options.activePoints);
      if (activePath.length > 0) {
        const liveStrokeWidth =
          options.activePressure !== null
            ? options.minStrokeWidth +
              (options.maxStrokeWidth - options.minStrokeWidth) * options.activePressure
            : (options.minStrokeWidth + options.maxStrokeWidth) / 2;
        commands.push({
          d: activePath,
          stroke: options.strokeColor,
          strokeWidth: liveStrokeWidth,
          strokeLinecap: "round",
          strokeLinejoin: "round",
        });
      }
    }

    return commands;
  }

  syncExternal(options: SignaturePadSyncOptions): void {
    this.syncStateSilent((prev) => {
      if (
        prev.width === options.width &&
        prev.height === options.height &&
        prev.minStrokeWidth === options.minStrokeWidth &&
        prev.maxStrokeWidth === options.maxStrokeWidth &&
        prev.disabled === options.disabled &&
        prev.invalid === options.invalid
      ) {
        return prev;
      }
      return {
        ...prev,
        width: options.width,
        height: options.height,
        minStrokeWidth: options.minStrokeWidth,
        maxStrokeWidth: options.maxStrokeWidth,
        disabled: options.disabled,
        invalid: options.invalid,
      };
    });
  }

  startStroke(point: CartesianPoint, activePressure: number | null): void {
    this.updateState((prev) => ({ ...prev, drawing: true, activePoints: [point], activePressure }));
  }

  appendPoint(point: CartesianPoint, nextPressure?: number | null): void {
    this.updateState((prev) => ({
      ...prev,
      activePoints: [...prev.activePoints, point],
      activePressure: nextPressure !== undefined ? nextPressure : prev.activePressure,
    }));
  }

  cancelActiveStroke(): void {
    this.updateState((prev) => ({
      ...prev,
      drawing: false,
      activePoints: [],
      activePressure: null,
    }));
  }

  setHistoryState(strokes: readonly SignatureStroke[], canUndo: boolean, canRedo: boolean): void {
    this.updateState((prev) => ({
      ...prev,
      strokes,
      canUndo,
      canRedo,
      drawing: false,
      activePoints: [],
      activePressure: null,
    }));
  }

  deriveCanvasSurfaceState(): "disabled" | "focus" | "invalid" | "rest" {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.drawing) {
      return "focus";
    }
    if (state.invalid) {
      return "invalid";
    }
    return "rest";
  }
}
