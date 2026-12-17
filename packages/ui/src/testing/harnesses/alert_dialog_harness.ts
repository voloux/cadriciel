import { HarnessDomController } from "../controllers/harness_dom_controller.js";

import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class AlertDialogHarness {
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
    return HarnessDomController.queryByRole(this.#root, "alertdialog");
  }

  isOpen(): boolean {
    return this.getDialog() !== null;
  }

  typeConfirmation(text: string): void {
    const dialog = this.getDialog();
    if (dialog === null) {
      throw new Error("AlertDialog is not open.");
    }
    const input =
      this.#testId !== undefined
        ? (HarnessDomController.queryByTestId(this.#root, `${this.#testId}-confirm-input`) ??
          dialog.querySelector("input"))
        : dialog.querySelector("input");
    if (input === null) {
      throw new Error("AlertDialog confirmation input was not found.");
    }
    HarnessDomController.setInputValue(input, text);
  }

  getConfirmButton(): HarnessElementNode | null {
    const dialog = this.getDialog();
    if (dialog === null) {
      return null;
    }
    if (this.#testId !== undefined) {
      const scoped = HarnessDomController.queryByTestId(this.#root, `${this.#testId}-confirm`);
      if (scoped !== null) {
        return scoped;
      }
    }
    const buttons = HarnessDomController.queryAll(dialog, "button, [role='button']");
    return buttons.at(-1) ?? null;
  }

  isConfirmDisabled(): boolean {
    const confirmBtn = this.getConfirmButton();
    return confirmBtn === null ? true : HarnessDomController.isDisabled(confirmBtn);
  }

  confirm(): void {
    const confirmBtn = this.getConfirmButton();
    if (confirmBtn === null) {
      throw new Error("AlertDialog confirm button was not found.");
    }
    HarnessDomController.click(confirmBtn);
  }

  cancel(): void {
    const dialog = this.getDialog();
    if (dialog === null) {
      return;
    }
    if (this.#testId !== undefined) {
      const scoped = HarnessDomController.queryByTestId(this.#root, `${this.#testId}-cancel`);
      if (scoped !== null) {
        HarnessDomController.click(scoped);
        return;
      }
    }
    const buttons = HarnessDomController.queryAll(dialog, "button, [role='button']");
    const first = buttons[0];
    if (first !== undefined) {
      HarnessDomController.click(first);
    }
  }
}
