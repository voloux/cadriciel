import { BaseController, StrokeSmoother, UndoRedoController } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { SignaturePadModel } from "../models/signature_pad_model.js";
import { computeStrokeWidth } from "../utils/compute_stroke_width.js";

import type { CartesianPoint } from "@voloux/ui/core";

import type { SignatureCanvasPointerEvent } from "../types/signature_canvas_pointer_event.js";
import type { SignaturePadState } from "../types/signature_pad_state.js";
import type { SignaturePadSyncOptions } from "../types/signature_pad_sync_options.js";
import type { SignatureStroke } from "../types/signature_stroke.js";
import type { SignatureVectorPath } from "../types/signature_vector_path.js";

export class SignaturePadController extends BaseController<SignaturePadState, SignaturePadModel> {
  readonly #history: UndoRedoController<readonly SignatureStroke[]>;
  #strokeCounter = 0;
  #startTime = 0;
  #origin: CartesianPoint | null = null;
  #pressureSamples: number[] = [];
  #onChange: ((paths: readonly string[]) => void) | undefined;
  #onExport: ((svgPaths: readonly string[]) => void) | undefined;

  constructor(
    modelOrWidth?: SignaturePadModel | number,
    height = 180,
    minStrokeWidth = 1.5,
    maxStrokeWidth = 4.5,
  ) {
    const model =
      modelOrWidth instanceof SignaturePadModel
        ? modelOrWidth
        : new SignaturePadModel(modelOrWidth ?? 400, height, minStrokeWidth, maxStrokeWidth);
    super(model);
    this.#history = new UndoRedoController<readonly SignatureStroke[]>({ initial: [] });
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
    return SignaturePadModel.buildVectorPaths(options);
  }

  syncOptions(options: SignaturePadSyncOptions): void {
    this.#onChange = options.onChange;
    this.#onExport = options.onExport;
    this.model.syncExternal(options);
  }

  handlePointerDown(event: SignatureCanvasPointerEvent): void {
    const state = this.getState();
    if (state.disabled || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    this.#startTime = Date.now();
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect === undefined || rect.width <= 0 || rect.height <= 0) {
      const hasDirectCoords =
        event.clientX >= 0 &&
        event.clientX <= state.width &&
        event.clientY >= 0 &&
        event.clientY <= state.height;
      this.#origin = hasDirectCoords ? null : { x: event.clientX, y: event.clientY };
    } else {
      this.#origin = null;
    }
    const point = this.#resolvePointFromEvent(event, state.width, state.height);
    this.#pressureSamples = [];
    const pressure = this.#extractPressure(event);
    let nextActivePressure: number | null = null;
    if (pressure !== null) {
      this.#pressureSamples.push(pressure);
      nextActivePressure = pressure;
    }
    this.model.startStroke(point, nextActivePressure);
  }

  handlePointerMove(event: SignatureCanvasPointerEvent): void {
    const state = this.getState();
    if (!state.drawing || state.disabled) {
      return;
    }
    const point = this.#resolvePointFromEvent(event, state.width, state.height);
    const pressure = this.#extractPressure(event);
    if (pressure !== null) {
      this.#pressureSamples.push(pressure);
      this.model.appendPoint(point, pressure);
    } else {
      this.model.appendPoint(point);
    }
  }

  finalizeStroke(event?: SignatureCanvasPointerEvent): void {
    DomInteractionController.safeReleasePointerCapture(event?.currentTarget, event?.pointerId);
    const state = this.getState();
    if (!state.drawing) {
      return;
    }
    if (state.activePoints.length === 0) {
      this.model.cancelActiveStroke();
      return;
    }

    const d = StrokeSmoother.smoothBezierStroke(state.activePoints);
    if (d.length === 0) {
      this.model.cancelActiveStroke();
      return;
    }

    const elapsed = Date.now() - this.#startTime;
    const baseStrokeWidth = computeStrokeWidth(
      state.activePoints,
      elapsed,
      state.minStrokeWidth,
      state.maxStrokeWidth,
    );
    let strokeWidth = baseStrokeWidth;
    if (this.#pressureSamples.length > 0) {
      const sum = this.#pressureSamples.reduce((acc, value) => acc + value, 0);
      const avgPressure = sum / this.#pressureSamples.length;
      const pressureWidth =
        state.minStrokeWidth + (state.maxStrokeWidth - state.minStrokeWidth) * avgPressure;
      strokeWidth = Math.max(
        state.minStrokeWidth,
        Math.min(state.maxStrokeWidth, Number(((baseStrokeWidth + pressureWidth) / 2).toFixed(2))),
      );
    }
    this.#pressureSamples = [];
    this.#strokeCounter += 1;

    const nextStroke: SignatureStroke = {
      id: `sig-stroke-${String(this.#strokeCounter)}`,
      d,
      strokeWidth,
    };
    const nextStrokes = [...state.strokes, nextStroke];
    this.#history.push(nextStrokes);
    this.model.setHistoryState(nextStrokes, this.#history.canUndo(), this.#history.canRedo());
    this.#onChange?.(nextStrokes.map((item) => item.d));
  }

  handleUndo(): boolean {
    const state = this.getState();
    if (state.disabled || !this.#history.canUndo()) {
      return false;
    }
    const previous = this.#history.undo();
    this.model.setHistoryState(previous, this.#history.canUndo(), this.#history.canRedo());
    this.#onChange?.(previous.map((item) => item.d));
    return true;
  }

  handleRedo(): boolean {
    const state = this.getState();
    if (state.disabled || !this.#history.canRedo()) {
      return false;
    }
    const restored = this.#history.redo();
    this.model.setHistoryState(restored, this.#history.canUndo(), this.#history.canRedo());
    this.#onChange?.(restored.map((item) => item.d));
    return true;
  }

  handleClear(): boolean {
    const state = this.getState();
    if (state.disabled || state.strokes.length === 0) {
      return false;
    }
    this.#history.push([]);
    this.model.setHistoryState([], this.#history.canUndo(), this.#history.canRedo());
    this.#onChange?.([]);
    return true;
  }

  handleExport(): boolean {
    const state = this.getState();
    if (state.disabled) {
      return false;
    }
    this.#onExport?.(state.strokes.map((item) => item.d));
    return true;
  }

  deriveCanvasSurfaceState(): "disabled" | "focus" | "invalid" | "rest" {
    return this.model.deriveCanvasSurfaceState();
  }

  #resolvePointFromEvent(
    event: SignatureCanvasPointerEvent,
    width: number,
    height: number,
  ): CartesianPoint {
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect !== undefined && rect.width > 0 && rect.height > 0) {
      // The SVG fills this box and its viewBox is fitted uniformly and centred
      // (default preserveAspectRatio), so a pad squeezed below `width` scales both
      // axes by the same factor. Scaling X and Y independently drew the stroke away
      // from the pointer on narrow screens.
      const scale = Math.min(rect.width / width, rect.height / height);
      const insetX = (rect.width - width * scale) / 2;
      const insetY = (rect.height - height * scale) / 2;
      const rawX = (event.clientX - rect.left - insetX) / scale;
      const rawY = (event.clientY - rect.top - insetY) / scale;
      return { x: Math.max(0, Math.min(width, rawX)), y: Math.max(0, Math.min(height, rawY)) };
    }
    const rawX = this.#origin !== null ? event.clientX - this.#origin.x + width / 2 : event.clientX;
    const rawY =
      this.#origin !== null ? event.clientY - this.#origin.y + height / 2 : event.clientY;
    return { x: Math.max(0, Math.min(width, rawX)), y: Math.max(0, Math.min(height, rawY)) };
  }

  #extractPressure(event: SignatureCanvasPointerEvent): number | null {
    const pressure =
      typeof event.pressure === "number" && event.pressure > 0 && event.pressure <= 1
        ? event.pressure
        : null;
    const isPen = event.pointerType === "pen";
    if (pressure !== null && (isPen || pressure !== 0.5)) {
      return pressure;
    }
    return null;
  }
}
