import { BaseModel } from "@voloux/ui/core";

import { SPARKLINE_WIDTH } from "../constants/sparkline_width.js";

import type { StatCardModelOptions } from "../types/stat_card_model_options.js";
import type { StatCardState } from "../types/stat_card_state.js";

export class StatCardModel extends BaseModel<StatCardState> {
  constructor(options: StatCardModelOptions = {}) {
    super({
      hoveredPointIndex: null,
      isScrubbing: false,
      sparklineWidth: options.initialWidth ?? SPARKLINE_WIDTH,
      sparklineDrawn: options.initialDrawn ?? false,
      cardFocused: false,
    });
  }

  setHoveredPointIndex(index: number | null): void {
    this.updateState((prev) =>
      prev.hoveredPointIndex === index ? prev : { ...prev, hoveredPointIndex: index },
    );
  }

  setIsScrubbing(isScrubbing: boolean): void {
    this.updateState((prev) =>
      prev.isScrubbing === isScrubbing ? prev : { ...prev, isScrubbing },
    );
  }

  setSparklineWidth(width: number): void {
    const resolved = Math.max(120, Math.round(width));
    this.updateState((prev) =>
      prev.sparklineWidth === resolved ? prev : { ...prev, sparklineWidth: resolved },
    );
  }

  setSparklineDrawn(drawn: boolean): void {
    this.updateState((prev) =>
      prev.sparklineDrawn === drawn ? prev : { ...prev, sparklineDrawn: drawn },
    );
  }

  setCardFocused(focused: boolean): void {
    this.updateState((prev) =>
      prev.cardFocused === focused ? prev : { ...prev, cardFocused: focused },
    );
  }
}
