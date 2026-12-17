import { HarnessDomController } from "../controllers/harness_dom_controller.js";

import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessKeyOptions } from "../types/harness_key_options.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class TabsHarness {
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

  getTabs(): readonly HarnessElementNode[] {
    return HarnessDomController.queryAllByRole(this.#scope(), "tab");
  }

  selectTabByText(label: string): void {
    const match = this.getTabs().find((tab) => HarnessDomController.getText(tab).includes(label));
    if (match === undefined) {
      throw new Error(`Tab matching "${label}" was not found.`);
    }
    HarnessDomController.click(match);
  }

  getSelectedTabText(): string | null {
    const active = this.getTabs().find((tab) => tab.getAttribute("aria-selected") === "true");
    return active !== undefined ? HarnessDomController.getText(active) : null;
  }

  pressKeyOnActiveTab(key: string, options?: HarnessKeyOptions): void {
    const active =
      this.getTabs().find((tab) => tab.getAttribute("aria-selected") === "true") ??
      this.getTabs()[0];
    if (active === undefined) {
      throw new Error("No tab elements found.");
    }
    HarnessDomController.pressKey(active, key, options);
  }
}
