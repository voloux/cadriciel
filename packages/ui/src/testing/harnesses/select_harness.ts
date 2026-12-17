import { HarnessDomController } from "../controllers/harness_dom_controller.js";

import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessKeyOptions } from "../types/harness_key_options.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class SelectHarness {
  readonly #root: HarnessRootNode;
  readonly #testId: string | undefined;

  constructor(root: HarnessRootNode, testId?: string) {
    this.#root = root;
    this.#testId = testId;
  }

  getTrigger(): HarnessElementNode {
    if (this.#testId !== undefined) {
      const trigger = HarnessDomController.queryByTestId(this.#root, `${this.#testId}-trigger`);
      if (trigger !== null) {
        return trigger;
      }
      const direct = HarnessDomController.queryByTestId(this.#root, this.#testId);
      if (direct !== null) {
        return direct;
      }
    }
    return HarnessDomController.getByRole(this.#root, "combobox");
  }

  open(): void {
    if (!this.isOpen()) {
      HarnessDomController.click(this.getTrigger());
    }
  }

  isOpen(): boolean {
    return HarnessDomController.isExpanded(this.getTrigger());
  }

  getOptions(): readonly HarnessElementNode[] {
    return HarnessDomController.queryAllByRole(this.#root, "option");
  }

  selectOptionByText(label: string): void {
    this.open();
    const options = this.getOptions();
    const match = options.find((opt) => HarnessDomController.getText(opt).includes(label));
    if (match === undefined) {
      throw new Error(`Select option matching "${label}" was not found.`);
    }
    HarnessDomController.click(match);
  }

  getSelectedText(): string {
    return HarnessDomController.getText(this.getTrigger());
  }

  pressKey(key: string, options?: HarnessKeyOptions): void {
    HarnessDomController.pressKey(this.getTrigger(), key, options);
  }
}
