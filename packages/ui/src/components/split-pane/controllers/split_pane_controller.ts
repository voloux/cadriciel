import { NodeBoundsReader, PresentationController } from "@voloux/ui/core";

import { SplitPaneModel } from "../models/split_pane_model.js";
import { clampSplitRatio } from "../utils/clamp_split_ratio.js";

import type { BoundingRect } from "@voloux/ui/core";

import type { SplitPaneOptions } from "../types/split_pane_options.js";
import type { SplitPaneState } from "../types/split_pane_state.js";

export class SplitPaneController extends PresentationController<SplitPaneState, SplitPaneModel> {
  #lastExpandedRatio: number;
  #lastClickTime = 0;
  #rootElement: unknown = null;
  #controlledRatio: number | undefined;
  #onRatioChange: ((ratio: number) => void) | undefined;

  constructor(modelOrOptions?: SplitPaneModel | SplitPaneOptions) {
    const model =
      modelOrOptions instanceof SplitPaneModel
        ? modelOrOptions
        : new SplitPaneModel(modelOrOptions);
    super(model);
    this.#lastExpandedRatio = model.getState().defaultRatio;
    if (!(modelOrOptions instanceof SplitPaneModel) && modelOrOptions !== undefined) {
      this.#controlledRatio = modelOrOptions.ratio;
      this.#onRatioChange = modelOrOptions.onRatioChange;
    }
  }

  syncOptions(options: SplitPaneOptions): void {
    this.#controlledRatio = options.ratio;
    this.#onRatioChange = options.onRatioChange;
    this.model.syncOptions(options);
  }

  setRootElement(node: unknown): void {
    this.#rootElement = node;
  }

  updateRatio(nextRatio: number): void {
    const { currentRatio } = this.getState();
    this.model.setInternalRatio(nextRatio, this.#controlledRatio !== undefined);
    if (nextRatio > 0) {
      this.#lastExpandedRatio = nextRatio;
    }
    if (nextRatio !== currentRatio) {
      this.#onRatioChange?.(nextRatio);
    }
  }

  updateFromSizePx(nextSizePx: number): void {
    const state = this.getState();
    this.updateRatio(
      clampSplitRatio(nextSizePx / state.effectiveSpan, state.minRatio, state.maxRatio),
    );
  }

  measureFromRect(rect: BoundingRect): void {
    const span = this.getState().isHorizontal ? rect.width : rect.height;
    this.model.setContainerSpan(span);
  }

  measureRootElement(): void {
    const rect = NodeBoundsReader.read(this.#rootElement);
    if (rect === null) {
      return;
    }
    const span = this.getState().isHorizontal ? rect.width : rect.height;
    this.model.setContainerSpan(span);
  }

  toggleCollapse(onTactile: () => void): void {
    const state = this.getState();
    onTactile();
    if (state.currentRatio === 0) {
      this.updateRatio(clampSplitRatio(this.#lastExpandedRatio, state.minRatio, state.maxRatio));
      return;
    }
    this.#lastExpandedRatio = state.currentRatio;
    this.updateRatio(0);
  }

  handleClick(now: number, onDoubleClick: () => void): void {
    if (now - this.#lastClickTime <= this.getState().doubleClickWindowMs) {
      this.#lastClickTime = 0;
      onDoubleClick();
      return;
    }
    this.#lastClickTime = now;
  }

  setFocused(focused: boolean): void {
    this.model.setFocused(focused);
  }

  setHovered(hovered: boolean): void {
    this.model.setHovered(hovered);
  }
}
