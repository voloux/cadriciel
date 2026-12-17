import { BaseController } from "../../mvc/index.js";
import { TreeModel } from "../models/tree_model.js";

import type { TreeNavigationKey } from "../types/tree_navigation_key.js";
import type { TreeOptions } from "../types/tree_options.js";
import type { TreeState } from "../types/tree_state.js";
import type { TreeVisibleNode } from "../types/tree_visible_node.js";

export class TreeController extends BaseController<TreeState, TreeModel> {
  constructor(modelOrOptions: TreeModel | TreeOptions) {
    super(modelOrOptions instanceof TreeModel ? modelOrOptions : new TreeModel(modelOrOptions));
  }

  getVisibleNodes(): readonly TreeVisibleNode[] {
    return this.model.getVisibleNodes();
  }

  getActiveId(): string | null {
    return this.model.getActiveId();
  }

  expand(id: string): void {
    this.model.expand(id);
  }

  collapse(id: string): void {
    this.model.collapse(id);
  }

  toggle(id: string): void {
    this.model.toggle(id);
  }

  moveFocus(key: TreeNavigationKey): string | null {
    return this.model.moveFocus(key);
  }
}
