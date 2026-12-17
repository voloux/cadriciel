import type { ConfigControlTextDraft } from "./config_control_text_draft.ts";

export interface ConfigControlRowState {
  readonly textDraft: ConfigControlTextDraft | null;
}
