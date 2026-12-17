import { HarnessDomController } from "../controllers/harness_dom_controller.js";

import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class ToastHarness {
  readonly #root: HarnessRootNode;

  constructor(root: HarnessRootNode) {
    this.#root = root;
  }

  getToasts(): readonly HarnessElementNode[] {
    return HarnessDomController.queryAll(this.#root, '[role="status"], [role="alert"]').filter(
      (node) => HarnessDomController.getText(node).length > 0,
    );
  }

  getToastTexts(): readonly string[] {
    return this.getToasts().map((node) => HarnessDomController.getText(node));
  }

  triggerUndo(): void {
    const buttons = HarnessDomController.queryAll(this.#root, "button, [role='button']");
    const undoBtn = buttons.find((btn) =>
      HarnessDomController.getText(btn).toLowerCase().includes("undo"),
    );
    if (undoBtn === undefined) {
      throw new Error("Toast Undo action button was not found.");
    }
    HarnessDomController.click(undoBtn);
  }

  dismissFirst(): void {
    const first = this.getToasts()[0];
    if (first === undefined) {
      return;
    }
    const dismissBtn = first.querySelector('[aria-label*="Dismiss"], [aria-label*="Close"]');
    if (dismissBtn !== null) {
      HarnessDomController.click(dismissBtn);
    }
  }
}
