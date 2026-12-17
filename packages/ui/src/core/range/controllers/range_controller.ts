import { BaseController } from "../../mvc/index.js";
import { RangeModel } from "../models/range_model.js";

import type { RangeOptions } from "../types/range_options.js";
import type { RangeState } from "../types/range_state.js";
import type { RangeValues } from "../types/range_values.js";

export class RangeController extends BaseController<RangeState, RangeModel> {
  constructor(modelOrOptions: RangeModel | RangeOptions) {
    super(modelOrOptions instanceof RangeModel ? modelOrOptions : new RangeModel(modelOrOptions));
  }

  getValues(): RangeValues {
    return this.model.getValues();
  }

  setThumbValue(thumbIndex: 0 | 1, rawValue: number): RangeValues {
    return this.model.setThumbValue(thumbIndex, rawValue);
  }

  panTrack(delta: number): RangeValues {
    return this.model.panTrack(delta);
  }

  getPercentages(): RangeValues {
    return this.model.getPercentages();
  }

  shouldMergeTooltips(trackWidthPx: number, minTooltipGapPx?: number): boolean {
    return this.model.shouldMergeTooltips(trackWidthPx, minTooltipGapPx);
  }
}
