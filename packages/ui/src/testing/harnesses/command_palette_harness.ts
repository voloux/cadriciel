import { HarnessDomController } from "../controllers/harness_dom_controller.js";

import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessKeyOptions } from "../types/harness_key_options.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class CommandPaletteHarness {
  readonly #root: HarnessRootNode;
  readonly #testId: string | undefined;

  constructor(root: HarnessRootNode, testId?: string) {
    this.#root = root;
    this.#testId = testId;
  }

  getDialog(): HarnessElementNode | null {
    if (this.#testId !== undefined) {
      return HarnessDomController.queryByTestId(this.#root, this.#testId);
    }
    return HarnessDomController.queryByRole(this.#root, "dialog");
  }

  isOpen(): boolean {
    return this.getDialog() !== null;
  }

  getInput(): HarnessElementNode {
    const dialog = this.getDialog();
    if (dialog === null) {
      throw new Error("CommandPalette is not open.");
    }
    const input = dialog.querySelector("input");
    if (input === null) {
      throw new Error("CommandPalette search input was not found.");
    }
    return input;
  }

  typeQuery(query: string): void {
    const input = this.getInput();
    input.focus();
    HarnessDomController.setInputValue(input, query);
  }

  getOptions(): readonly HarnessElementNode[] {
    const dialog = this.getDialog();
    if (dialog === null) {
      return [];
    }
    return HarnessDomController.queryAllByRole(dialog, "option");
  }

  selectOptionByText(label: string): void {
    const match = this.getOptions().find((opt) =>
      HarnessDomController.getText(opt).includes(label),
    );
    if (match === undefined) {
      throw new Error(`CommandPalette option matching "${label}" was not found.`);
    }
    HarnessDomController.click(match);
  }

  pressKey(key: string, options?: HarnessKeyOptions): void {
    HarnessDomController.pressKey(this.getInput(), key, options);
  }
}
