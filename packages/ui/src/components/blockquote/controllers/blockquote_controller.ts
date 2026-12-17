import { PresentationController } from "@voloux/ui/core";

import { BlockquoteModel } from "../models/blockquote_model.js";

import type { BlockquoteOptions } from "../types/blockquote_options.js";
import type { BlockquoteState } from "../types/blockquote_state.js";

export class BlockquoteController extends PresentationController<BlockquoteState, BlockquoteModel> {
  #collapseTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(modelOrOptions?: BlockquoteModel | BlockquoteOptions) {
    super(
      modelOrOptions instanceof BlockquoteModel
        ? modelOrOptions
        : new BlockquoteModel(modelOrOptions),
    );
  }

  syncOptions(options: BlockquoteOptions): void {
    this.model.syncOptions(options);
  }

  toggleExpanded(): void {
    this.clearCollapseTimer();
    const state = this.getState();
    const nextExpanded = !state.expanded;
    this.model.setExpanded(nextExpanded);
    if (nextExpanded) {
      this.model.setClamped(false);
    } else if (state.reducedMotion || state.collapseDelayMs <= 0) {
      this.model.setClamped(true);
    } else {
      this.#collapseTimer = setTimeout(() => {
        this.#collapseTimer = null;
        this.model.setClamped(true);
      }, state.collapseDelayMs);
    }
  }

  setToggleHovered(hovered: boolean): void {
    this.model.setToggleHovered(hovered);
  }

  setTogglePressed(pressed: boolean): void {
    this.model.setTogglePressed(pressed);
  }

  clearCollapseTimer(): void {
    if (this.#collapseTimer !== null) {
      clearTimeout(this.#collapseTimer);
      this.#collapseTimer = null;
    }
  }

  protected override onUnmount(): void {
    this.clearCollapseTimer();
  }
}
