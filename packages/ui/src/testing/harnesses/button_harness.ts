import { HarnessDomController } from "../controllers/harness_dom_controller.js";

import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class ButtonHarness {
  readonly #root: HarnessRootNode;
  readonly #testId: string | undefined;

  constructor(root: HarnessRootNode, testId?: string) {
    this.#root = root;
    this.#testId = testId;
  }

  getElement(): HarnessElementNode {
    if (this.#testId !== undefined) {
      return HarnessDomController.getByTestId(this.#root, this.#testId);
    }
    const nativeBtn = this.#root.querySelector("button");
    if (nativeBtn !== null) {
      return nativeBtn;
    }
    return HarnessDomController.getByRole(this.#root, "button");
  }

  press(): void {
    HarnessDomController.click(this.getElement());
  }

  isDisabled(): boolean {
    return HarnessDomController.isDisabled(this.getElement());
  }

  isAccessibleDisabled(): boolean {
    const el = this.getElement();
    return el.getAttribute("aria-disabled") === "true" && el.getAttribute("disabled") === null;
  }

  isLoading(): boolean {
    return this.getElement().getAttribute("aria-busy") === "true";
  }

  getLabel(): string {
    const el = this.getElement();
    const ariaLabel = el.getAttribute("aria-label");
    if (ariaLabel !== null && ariaLabel.length > 0) {
      return ariaLabel;
    }
    return HarnessDomController.getText(el);
  }
}
