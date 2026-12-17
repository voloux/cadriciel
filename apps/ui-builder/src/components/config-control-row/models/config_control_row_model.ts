import { BaseModel } from "@voloux/ui/core";

import type { ConfigControlRowState } from "../types/config_control_row_state.ts";
import type { ConfigControlTextDraft } from "../types/config_control_text_draft.ts";

export class ConfigControlRowModel extends BaseModel<ConfigControlRowState> {
  constructor() {
    super({ textDraft: null });
  }

  setTextDraft(textDraft: ConfigControlTextDraft | null): void {
    this.updateState((prev) => (prev.textDraft === textDraft ? prev : { ...prev, textDraft }));
  }

  clearTextDraft(): void {
    this.updateState((prev) => (prev.textDraft === null ? prev : { ...prev, textDraft: null }));
  }
}
