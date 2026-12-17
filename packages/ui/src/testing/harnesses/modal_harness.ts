import { HarnessDomController } from "../controllers/harness_dom_controller.js";

import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class ModalHarness {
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

  getTitle(): string | null {
    const dialog = this.getDialog();
    if (dialog === null) {
      return null;
    }
    const labelledBy = dialog.getAttribute("aria-labelledby");
    if (labelledBy !== null && labelledBy.length > 0) {
      const titleEl = this.#root.querySelector(`[id="${labelledBy}"]`);
      if (titleEl !== null) {
        return HarnessDomController.getText(titleEl);
      }
    }
    const heading = dialog.querySelector("h1, h2, h3, [role='heading']");
    return heading !== null ? HarnessDomController.getText(heading) : null;
  }

  closeWithEscape(): void {
    const dialog = this.getDialog();
    if (dialog !== null) {
      HarnessDomController.pressKey(dialog, "Escape");
    }
  }

  closeWithButton(): void {
    const dialog = this.getDialog();
    if (dialog === null) {
      return;
    }
    if (this.#testId !== undefined) {
      const scoped = HarnessDomController.queryByTestId(this.#root, `${this.#testId}-close`);
      if (scoped !== null) {
        HarnessDomController.click(scoped);
        return;
      }
    }
    const buttons = HarnessDomController.queryAll(dialog, "button, [role='button']");
    for (const button of buttons) {
      const label = (button.getAttribute("aria-label") ?? "").toLowerCase();
      if (label.includes("close")) {
        HarnessDomController.click(button);
        return;
      }
    }
  }
}
