import { HarnessDomController } from "../controllers/harness_dom_controller.js";

import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class DropdownMenuHarness {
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
      const container = HarnessDomController.queryByTestId(this.#root, this.#testId);
      const innerBtn = container?.querySelector("button, [role='button']");
      if (innerBtn !== null && innerBtn !== undefined) {
        return innerBtn;
      }
    }
    const popupTrigger = this.#root.querySelector('[aria-haspopup="menu"]');
    if (popupTrigger !== null) {
      return popupTrigger;
    }
    return HarnessDomController.getByRole(this.#root, "button");
  }

  open(): void {
    if (!this.isOpen()) {
      HarnessDomController.click(this.getTrigger());
    }
  }

  isOpen(): boolean {
    return HarnessDomController.queryByRole(this.#root, "menu") !== null;
  }

  getMenuItems(): readonly HarnessElementNode[] {
    return HarnessDomController.queryAll(
      this.#root,
      '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]',
    );
  }

  selectItemByText(label: string): void {
    this.open();
    const match = this.getMenuItems().find((item) =>
      HarnessDomController.getText(item).includes(label),
    );
    if (match === undefined) {
      throw new Error(`DropdownMenu item matching "${label}" was not found.`);
    }
    HarnessDomController.click(match);
  }

  closeWithEscape(): void {
    const menu = HarnessDomController.queryByRole(this.#root, "menu");
    if (menu !== null) {
      HarnessDomController.pressKey(menu, "Escape");
    }
  }
}
