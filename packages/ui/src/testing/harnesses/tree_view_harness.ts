import { HarnessDomController } from "../controllers/harness_dom_controller.js";

import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessKeyOptions } from "../types/harness_key_options.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class TreeViewHarness {
  readonly #root: HarnessRootNode;
  readonly #testId: string | undefined;

  constructor(root: HarnessRootNode, testId?: string) {
    this.#root = root;
    this.#testId = testId;
  }

  #scope(): HarnessRootNode {
    if (this.#testId !== undefined) {
      const container = HarnessDomController.queryByTestId(this.#root, this.#testId);
      if (container !== null) {
        return container;
      }
    }
    return this.#root;
  }

  getItems(): readonly HarnessElementNode[] {
    return HarnessDomController.queryAllByRole(this.#scope(), "treeitem");
  }

  getExpandedItems(): readonly HarnessElementNode[] {
    return this.getItems().filter((item) => item.getAttribute("aria-expanded") === "true");
  }

  selectItemByText(label: string): void {
    const match = this.getItems().find((item) =>
      HarnessDomController.getText(item).includes(label),
    );
    if (match === undefined) {
      throw new Error(`TreeView item matching "${label}" was not found.`);
    }
    HarnessDomController.click(match);
  }

  pressKeyOnItem(label: string, key: string, options?: HarnessKeyOptions): void {
    const match = this.getItems().find((item) =>
      HarnessDomController.getText(item).includes(label),
    );
    if (match === undefined) {
      throw new Error(`TreeView item matching "${label}" was not found.`);
    }
    match.focus();
    HarnessDomController.pressKey(match, key, options);
  }
}
