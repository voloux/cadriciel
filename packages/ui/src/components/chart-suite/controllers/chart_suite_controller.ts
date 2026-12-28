import { BaseController, isBrowserShortcut } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { chartSuiteDefaults } from "../constants/chart_suite_defaults.js";
import { ChartSuiteModel } from "../models/chart_suite_model.js";
import { hitTestChartPoint } from "../utils/hit_test_chart_point.js";

import type { BoundingRect } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";

import type { ChartStageKeyEvent } from "../types/chart_stage_key_event.js";
import type { ChartStagePointerEvent } from "../types/chart_stage_pointer_event.js";
import type { ChartStagePointerPos } from "../types/chart_stage_pointer_pos.js";
import type { ChartSuiteOptions } from "../types/chart_suite_options.js";
import type { ChartSuiteState } from "../types/chart_suite_state.js";

export class ChartSuiteController extends BaseController<ChartSuiteState, ChartSuiteModel> {
  #dragPointerId: number | null = null;
  #brushAnchor: number | null = null;
  #brushRange: readonly [number, number] | null = null;
  /** The mark under a press whose click is still to come. */
  #pressedIndex: number | null = null;
  #isPointerDown = false;
  #keepsTooltip = false;
  #lastHapticIndex: number | null = null;
  #lastHapticTime = 0;

  constructor(modelOrOptions?: ChartSuiteModel | ChartSuiteOptions) {
    super(
      modelOrOptions instanceof ChartSuiteModel
        ? modelOrOptions
        : new ChartSuiteModel(modelOrOptions),
    );
  }

  static #resolveCategoryForKey(key: string, current: number | null, count: number): number | null {
    switch (key) {
      case "ArrowLeft": {
        return Math.max(0, (current ?? count) - 1);
      }
      case "ArrowRight": {
        return Math.min(count - 1, (current ?? -1) + 1);
      }
      case "Home": {
        return 0;
      }
      case "End": {
        return count - 1;
      }
      default: {
        return null;
      }
    }
  }

  syncOptions(options: ChartSuiteOptions): void {
    this.model.syncOptions(options);
  }

  handleStageMeasure(rect: BoundingRect): void {
    if (rect.width > 0) {
      this.model.setMeasuredWidth(rect.width);
    }
  }

  handleTooltipMeasure(rect: BoundingRect): void {
    this.model.setTooltipSize(rect.width, rect.height);
  }

  toggleSeries(seriesId: string): void {
    this.model.toggleSeries(seriesId);
  }

  toggleTable(): void {
    this.model.toggleTable();
  }

  setHoveredSeriesId(seriesId: string | null): void {
    this.model.setHoveredSeriesId(seriesId);
  }

  clearHoveredSeriesIdIf(seriesId: string): void {
    this.model.clearHoveredSeriesIdIf(seriesId);
  }

  describeCategory(idx: number, formatValue: (value: number) => string): string {
    const state = this.getState();
    const values: string[] = [];
    for (const s of state.inspectedSeries) {
      const pt = s.data[idx];
      if (pt !== undefined) {
        values.push(`${s.label} ${formatValue(pt.value)}`);
      }
    }
    const label = state.categories[idx] ?? "";
    return values.length > 0 ? `${label}: ${values.join(", ")}` : label;
  }

  /** Shows the values of a category beside its mark, or leaves them beside the pointer. */
  activateCategoryByIndex(idx: number): void {
    const state = this.getState();
    if (state.hoveredIndex === idx && state.pointerPos !== null) {
      return;
    }
    const mark = state.marks[idx];
    this.model.setInteractionState({
      hoveredIndex: idx,
      lastHoveredIndex: idx,
      pointerPos: mark === undefined ? null : { x: mark.x, y: mark.y },
    });
  }

  /**
   * A press on the part of a category. Parts of neighbors can overlap, so what the pointer has hit
   * counts. Keys and assistive technology press without a pointer.
   */
  handleCategoryPress(idx: number): void {
    const pressed = this.#pressedIndex ?? idx;
    this.#pressedIndex = null;
    // React Native presses the mark before the finger leaves the chart, a browser does afterward.
    this.#keepsTooltip = this.#isPointerDown;
    this.activateCategoryByIndex(pressed);
  }

  /** The mark that a press has hit, so that the focus can go there. */
  getPressedIndex(): number | null {
    return this.#pressedIndex;
  }

  /** A tap keeps the tooltip open after the finger is gone. */
  handleStageClick(): void {
    const pressed = this.#pressedIndex;
    this.#pressedIndex = null;
    if (pressed !== null) {
      this.activateCategoryByIndex(pressed);
    }
  }

  handleStagePointerDown(
    event: ChartStagePointerEvent,
    callbacks: {
      readonly onBrushChange?: ((range: readonly [number, number]) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const state = this.getState();
    this.#pressedIndex = null;
    if (state.type === "sparkline" || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    this.#isPointerDown = true;
    this.#keepsTooltip = false;
    const hit = this.#hitTestFromEvent(event);
    this.#pressedIndex = hit?.hitIdx ?? null;
    if (hit === null || !state.scrubbingEnabled) {
      return;
    }
    this.#dragPointerId = event.pointerId ?? 0;
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    let nextBrush: readonly [number, number] | null | undefined;
    if (hit.hitIdx !== null) {
      this.#emitThrottledSelectionHaptic(hit.hitIdx, callbacks.onHaptic);
      if (callbacks.onBrushChange !== undefined) {
        this.#brushAnchor = hit.hitIdx;
        this.#brushRange = [hit.hitIdx, hit.hitIdx];
        nextBrush = this.#brushRange;
      }
    }
    this.model.setInteractionState({
      pointerPos: hit.pos,
      hoveredIndex: hit.hitIdx,
      lastHoveredIndex: hit.hitIdx ?? undefined,
      brushRange: nextBrush,
    });
  }

  handleStagePointerMove(
    event: ChartStagePointerEvent,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    const state = this.getState();
    if (state.type === "sparkline") {
      return;
    }
    const hit = this.#hitTestFromEvent(event);
    if (hit === null) {
      return;
    }
    if (hit.hitIdx !== this.#pressedIndex) {
      this.#pressedIndex = null;
    }
    let nextBrush: readonly [number, number] | null | undefined;
    if (hit.hitIdx !== null && this.#dragPointerId !== null) {
      this.#emitThrottledSelectionHaptic(hit.hitIdx, onHaptic);
      if (this.#brushAnchor !== null) {
        const start = Math.min(this.#brushAnchor, hit.hitIdx);
        const end = Math.max(this.#brushAnchor, hit.hitIdx);
        this.#brushRange = [start, end];
        nextBrush = this.#brushRange;
      }
    }
    this.model.setInteractionState({
      pointerPos: hit.pos,
      hoveredIndex: hit.hitIdx,
      lastHoveredIndex: hit.hitIdx ?? undefined,
      brushRange: nextBrush,
    });
  }

  handleStagePointerEnd(
    event: ChartStagePointerEvent,
    callbacks: {
      readonly onBrushChange?: ((range: readonly [number, number]) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    this.#isPointerDown = false;
    if (this.#dragPointerId === null) {
      return;
    }
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId);
    this.#dragPointerId = null;
    const anchor = this.#brushAnchor;
    const finalRange = this.#brushRange;
    this.#brushAnchor = null;
    this.#brushRange = null;
    if (anchor !== null && finalRange !== null && finalRange[0] !== finalRange[1]) {
      callbacks.onHaptic?.("snap");
      callbacks.onBrushChange?.(finalRange);
    }
    this.model.setInteractionState({ brushRange: null });
  }

  handleStagePointerLeave(): void {
    if (this.#dragPointerId !== null) {
      return;
    }
    if (this.#keepsTooltip) {
      this.#keepsTooltip = false;
      this.model.setInteractionState({ pointerPos: null });
      return;
    }
    this.#lastHapticIndex = null;
    this.model.setInteractionState({ hoveredIndex: null, pointerPos: null });
  }

  /** Returns the category an arrow key, Home, or End moved to, so that focus can follow. */
  handleStageKeyDown(
    event: ChartStageKeyEvent,
    onHaptic?: (event: HapticEvent) => void,
  ): number | null {
    const state = this.getState();
    if (state.type === "sparkline" || state.categories.length === 0 || isBrowserShortcut(event)) {
      return null;
    }
    if (event.key === "Escape") {
      if (state.hoveredIndex === null && state.brushRange === null) {
        return null;
      }
      event.preventDefault();
      this.#brushAnchor = null;
      this.#brushRange = null;
      this.model.setInteractionState({ hoveredIndex: null, pointerPos: null, brushRange: null });
      return null;
    }
    const next = ChartSuiteController.#resolveCategoryForKey(
      event.key,
      state.hoveredIndex,
      state.categories.length,
    );
    if (next === null) {
      return null;
    }
    event.preventDefault();
    onHaptic?.(next === state.hoveredIndex ? "boundary" : "selection");
    this.activateCategoryByIndex(next);
    return next;
  }

  protected override onMount(): void {
    if (this.getState().mounted) {
      return;
    }
    if (typeof globalThis.requestAnimationFrame === "function") {
      const rafId = globalThis.requestAnimationFrame(() => {
        this.model.setMounted(true);
      });
      this.registerDisposable(() => {
        if (typeof globalThis.cancelAnimationFrame === "function") {
          globalThis.cancelAnimationFrame(rafId);
        }
      });
      return;
    }
    const timerId = setTimeout(() => {
      this.model.setMounted(true);
    }, 0);
    this.registerDisposable(() => {
      clearTimeout(timerId);
    });
  }

  #hitTestFromEvent(
    event: ChartStagePointerEvent,
  ): { readonly pos: ChartStagePointerPos; readonly hitIdx: number | null } | null {
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect === undefined || rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const state = this.getState();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const hitIdx = hitTestChartPoint({
      type: state.type,
      series: state.visibleSeries,
      width: state.effectiveWidth,
      height: state.height,
      pointerX: x,
      pointerY: y,
    });
    return { pos: { x, y }, hitIdx };
  }

  #emitThrottledSelectionHaptic(
    nextIndex: number | null,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    if (nextIndex === null || nextIndex === this.#lastHapticIndex) {
      return;
    }
    const now = Date.now();
    if (now - this.#lastHapticTime >= chartSuiteDefaults.hapticThrottleMs) {
      this.#lastHapticTime = now;
      this.#lastHapticIndex = nextIndex;
      onHaptic?.("selection");
    }
  }
}
