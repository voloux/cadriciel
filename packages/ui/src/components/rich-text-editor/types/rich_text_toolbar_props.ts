import type { RichTextEngineState } from "@voloux/ui/core";

import type { RichTextEditorController } from "../controllers/rich_text_editor_controller.js";
import type { RichTextEditorState } from "./rich_text_editor_state.js";
import type { RichTextToolbarAction } from "./rich_text_toolbar_action.js";
import type { RichTextToolbarActionId } from "./rich_text_toolbar_action_id.js";

export interface RichTextToolbarProps {
  readonly controller: RichTextEditorController;
  readonly actions: readonly RichTextToolbarAction[];
  readonly engineState: Readonly<RichTextEngineState>;
  readonly uiState: Readonly<RichTextEditorState>;
  readonly reducedMotion: boolean;
  readonly onAction: (id: RichTextToolbarActionId) => void;
  readonly testId?: string | undefined;
}
