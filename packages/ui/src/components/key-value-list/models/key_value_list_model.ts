import { BaseModel } from "@voloux/ui/core";

import type { KeyValueListModelOptions } from "../types/key_value_list_model_options.js";
import type { KeyValueListState } from "../types/key_value_list_state.js";

export class KeyValueListModel extends BaseModel<KeyValueListState> {
  constructor(options: KeyValueListModelOptions = {}) {
    super({
      itemCount: options.itemCount ?? 0,
      columns: options.columns ?? 1,
      dividers: options.dividers ?? false,
      hoveredCopyKey: null,
      focusedCopyKey: null,
    });
  }

  syncOptions(options: KeyValueListModelOptions): void {
    const itemCount = options.itemCount ?? 0;
    const columns = options.columns ?? 1;
    const dividers = options.dividers ?? false;
    this.syncStateSilent((prev) =>
      prev.itemCount === itemCount && prev.columns === columns && prev.dividers === dividers
        ? prev
        : { ...prev, itemCount, columns, dividers },
    );
  }

  setHoveredCopyKey(key: string | null): void {
    this.updateState((prev) =>
      prev.hoveredCopyKey === key ? prev : { ...prev, hoveredCopyKey: key },
    );
  }

  setFocusedCopyKey(key: string | null): void {
    this.updateState((prev) =>
      prev.focusedCopyKey === key ? prev : { ...prev, focusedCopyKey: key },
    );
  }
}
