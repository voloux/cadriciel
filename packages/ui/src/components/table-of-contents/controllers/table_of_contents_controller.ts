import { BaseController } from "@voloux/ui/core";

import { TableOfContentsModel } from "../models/table_of_contents_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { TableOfContentsItem } from "../types/table_of_contents_item.js";
import type { TableOfContentsModelOptions } from "../types/table_of_contents_model_options.js";
import type { TableOfContentsState } from "../types/table_of_contents_state.js";

export class TableOfContentsController extends BaseController<
  TableOfContentsState,
  TableOfContentsModel
> {
  constructor(modelOrOptions: TableOfContentsModel | TableOfContentsModelOptions) {
    super(
      modelOrOptions instanceof TableOfContentsModel
        ? modelOrOptions
        : new TableOfContentsModel(modelOrOptions),
    );
  }

  syncOptions(options: TableOfContentsModelOptions): void {
    this.model.syncOptions(options);
  }

  toggleExpanded(onHaptic?: (event: HapticEvent) => void): void {
    onHaptic?.("selection");
    this.model.toggleExpanded();
  }

  selectItem(
    item: TableOfContentsItem,
    callbacks?: {
      readonly onSelect?: ((id: string, item: TableOfContentsItem) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    callbacks?.onHaptic?.("selection");
    callbacks?.onSelect?.(item.id, item);
  }

  setHoveredId(id: string | null): void {
    this.model.setHoveredId(id);
  }

  clearHoveredId(id: string): void {
    this.model.clearHoveredId(id);
  }
}
