import { BaseModel, DisclosureModel } from "@voloux/ui/core";

import type { TimelineModelOptions } from "../types/timeline_model_options.js";
import type { TimelineState } from "../types/timeline_state.js";

export class TimelineModel extends BaseModel<TimelineState> {
  readonly #disclosureModel: DisclosureModel;

  constructor(options: TimelineModelOptions = {}) {
    const disclosureModel = new DisclosureModel({
      mode: "multiple",
      collapsible: true,
      initialOpenIds: options.initialExpandedIds,
    });
    super({ expandedIds: disclosureModel.getOpenIds() });
    this.#disclosureModel = disclosureModel;
  }

  getDisclosureModel(): DisclosureModel {
    return this.#disclosureModel;
  }

  isExpanded(itemId: string): boolean {
    return this.#disclosureModel.isOpen(itemId);
  }

  toggleItem(itemId: string): readonly string[] {
    const nextExpandedIds = this.#disclosureModel.toggle(itemId);
    this.setState({ expandedIds: nextExpandedIds });
    return nextExpandedIds;
  }
}
