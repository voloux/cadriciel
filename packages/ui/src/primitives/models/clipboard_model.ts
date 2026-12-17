import { BaseModel } from "@voloux/ui/core";

import type { ClipboardState } from "../types/clipboard_state.js";

export class ClipboardModel extends BaseModel<ClipboardState> {
  static readonly DEFAULT_RESET_MS = 2000;

  constructor(initialCopied = false) {
    super({ copied: initialCopied });
  }

  setCopied(copied: boolean): void {
    this.updateState((prev) => (prev.copied === copied ? prev : { copied }));
  }
}
