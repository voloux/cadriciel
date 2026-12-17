import { HarnessDomController } from "../controllers/harness_dom_controller.js";

import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class FormFieldHarness {
  readonly #root: HarnessRootNode;
  readonly #testId: string | undefined;

  constructor(root: HarnessRootNode, testId?: string) {
    this.#root = root;
    this.#testId = testId;
  }

  #scope(): HarnessRootNode {
    if (this.#testId !== undefined) {
      return HarnessDomController.getByTestId(this.#root, this.#testId);
    }
    return this.#root;
  }

  getControl(): HarnessElementNode {
    const control = this.#scope().querySelector(
      'input, textarea, select, [role="combobox"], [role="spinbutton"], [role="switch"]',
    );
    if (control === null) {
      throw new Error("FormField control element was not found.");
    }
    return control;
  }

  getLabelText(): string | null {
    const label = this.#scope().querySelector("label");
    return label !== null ? HarnessDomController.getText(label) : null;
  }

  getErrorText(): string | null {
    const alert = HarnessDomController.queryByRole(this.#scope(), "alert");
    return alert !== null ? HarnessDomController.getText(alert) : null;
  }

  getDescriptionText(): string | null {
    const control = this.getControl();
    const describedBy = control.getAttribute("aria-describedby");
    if (describedBy === null || describedBy.length === 0) {
      return null;
    }
    const ids = describedBy.split(/\s+/);
    for (const id of ids) {
      const target = this.#root.querySelector(`[id="${id}"]`);
      if (target !== null && target.getAttribute("role") !== "alert") {
        return HarnessDomController.getText(target);
      }
    }
    return null;
  }

  isInvalid(): boolean {
    return this.getControl().getAttribute("aria-invalid") === "true";
  }
}
