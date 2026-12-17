import { PresentationController } from "@voloux/ui/core";

import { MasonryModel } from "../models/masonry_model.js";
import { distributeMasonryColumns } from "../utils/distribute_masonry_columns.js";

import type { MasonryColumn } from "../types/masonry_column.js";
import type { MasonryItem } from "../types/masonry_item.js";
import type { MasonryOptions } from "../types/masonry_options.js";
import type { MasonryState } from "../types/masonry_state.js";

export class MasonryController extends PresentationController<MasonryState, MasonryModel> {
  constructor(modelOrOptions?: MasonryModel | MasonryOptions) {
    super(
      modelOrOptions instanceof MasonryModel ? modelOrOptions : new MasonryModel(modelOrOptions),
    );
  }

  static extractItemKey(child: unknown, fallbackCounter: number): string {
    if (
      typeof child === "object" &&
      child !== null &&
      "key" in child &&
      typeof child.key === "string"
    ) {
      return child.key;
    }
    return `m-${String(fallbackCounter)}`;
  }

  static distributeColumns(
    items: readonly MasonryItem[],
    columnCount: number,
  ): readonly MasonryColumn[] {
    return distributeMasonryColumns(items, columnCount);
  }

  syncOptions(options: MasonryOptions): void {
    this.model.syncOptions(options);
  }
}
