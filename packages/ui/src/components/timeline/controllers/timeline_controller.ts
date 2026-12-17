import { BaseController, DisclosureController } from "@voloux/ui/core";

import { TimelineModel } from "../models/timeline_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { TimelineModelOptions } from "../types/timeline_model_options.js";
import type { TimelineState } from "../types/timeline_state.js";

export class TimelineController extends BaseController<TimelineState, TimelineModel> {
  readonly #disclosureController: DisclosureController;

  constructor(modelOrOptions?: TimelineModel | TimelineModelOptions) {
    const model =
      modelOrOptions instanceof TimelineModel ? modelOrOptions : new TimelineModel(modelOrOptions);
    super(model);
    this.#disclosureController = new DisclosureController(model.getDisclosureModel());
  }

  getDisclosureController(): DisclosureController {
    return this.#disclosureController;
  }

  isExpanded(itemId: string): boolean {
    return this.model.isExpanded(itemId);
  }

  toggleItem(itemId: string, onTactile?: (event: HapticEvent) => void): readonly string[] {
    const nextIds = this.model.toggleItem(itemId);
    onTactile?.("selection");
    return nextIds;
  }
}
