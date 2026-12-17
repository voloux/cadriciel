import { PresentationController } from "@voloux/ui/core";

import { InlineCodeModel } from "../models/inline_code_model.js";

import type { InlineCodeOptions } from "../types/inline_code_options.js";
import type { InlineCodeState } from "../types/inline_code_state.js";

export class InlineCodeController extends PresentationController<InlineCodeState, InlineCodeModel> {
  constructor(modelOrOptions?: InlineCodeModel | InlineCodeOptions) {
    super(
      modelOrOptions instanceof InlineCodeModel
        ? modelOrOptions
        : new InlineCodeModel(modelOrOptions),
    );
  }

  syncOptions(options: InlineCodeOptions): void {
    this.model.syncOptions(options);
  }

  setHovered(hovered: boolean): void {
    this.model.setHovered(hovered);
  }

  setPressed(pressed: boolean): void {
    this.model.setPressed(pressed);
  }

  copyCode(copy: (value: string) => Promise<boolean>, onCopied: () => void): void {
    const { resolvedCopyValue } = this.getState();
    if (resolvedCopyValue.length === 0) {
      return;
    }
    const runCopy = async (): Promise<void> => {
      const didCopy = await copy(resolvedCopyValue);
      if (didCopy) {
        onCopied();
      }
    };
    void runCopy();
  }
}
