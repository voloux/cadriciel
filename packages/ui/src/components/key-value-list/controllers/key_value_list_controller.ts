import { BaseController } from "@voloux/ui/core";

import { KeyValueListModel } from "../models/key_value_list_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { KeyValueListModelOptions } from "../types/key_value_list_model_options.js";
import type { KeyValueListState } from "../types/key_value_list_state.js";

export class KeyValueListController extends BaseController<KeyValueListState, KeyValueListModel> {
  constructor(modelOrOptions?: KeyValueListModel | KeyValueListModelOptions) {
    const model =
      modelOrOptions instanceof KeyValueListModel
        ? modelOrOptions
        : new KeyValueListModel(modelOrOptions);
    super(model);
  }

  syncOptions(options: KeyValueListModelOptions): void {
    this.model.syncOptions(options);
  }

  handleCopyHoverIn(key: string): void {
    this.model.setHoveredCopyKey(key);
  }

  handleCopyHoverOut(): void {
    this.model.setHoveredCopyKey(null);
  }

  handleCopyFocus(key: string, shouldShowFocusRing: boolean): void {
    this.model.setFocusedCopyKey(shouldShowFocusRing ? key : null);
  }

  handleCopyBlur(): void {
    this.model.setFocusedCopyKey(null);
  }

  async copyValue(
    key: string,
    text: string,
    copyFn: (value: string) => Promise<boolean>,
    onCopy?: (itemKey: string, value: string) => void,
    onTactile?: (event: HapticEvent) => void,
  ): Promise<boolean> {
    const ok = await copyFn(text);
    if (ok) {
      onTactile?.("success");
      onCopy?.(key, text);
    }
    return ok;
  }
}
