import { HarnessDomController } from "../controllers/harness_dom_controller.js";

import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessKeyOptions } from "../types/harness_key_options.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class ComboboxHarness {
  readonly #root: HarnessRootNode;
  readonly #testId: string | undefined;

  constructor(root: HarnessRootNode, testId?: string) {
    this.#root = root;
    this.#testId = testId;
  }

  getInput(): HarnessElementNode {
    if (this.#testId !== undefined) {
      const input = HarnessDomController.queryByTestId(this.#root, `${this.#testId}-input`);
      if (input !== null) {
        return input;
      }
      const container = HarnessDomController.queryByTestId(this.#root, this.#testId);
      const inner = container?.querySelector("input");
      if (inner !== null && inner !== undefined) {
        return inner;
      }
    }
    const byRole = HarnessDomController.queryByRole(this.#root, "combobox");
    if (byRole !== null) {
      return byRole;
    }
    const input = this.#root.querySelector("input");
    if (input === null) {
      throw new Error("Combobox input element was not found.");
    }
    return input;
  }

  typeQuery(query: string): void {
    const input = this.getInput();
    input.focus();
    HarnessDomController.setInputValue(input, query);
  }

  getOptions(): readonly HarnessElementNode[] {
    return HarnessDomController.queryAllByRole(this.#root, "option");
  }

  selectOptionByText(label: string): void {
    const match = this.getOptions().find((opt) =>
      HarnessDomController.getText(opt).includes(label),
    );
    if (match === undefined) {
      throw new Error(`Combobox option matching "${label}" was not found.`);
    }
    HarnessDomController.click(match);
  }

  pressKey(key: string, options?: HarnessKeyOptions): void {
    HarnessDomController.pressKey(this.getInput(), key, options);
  }
}
