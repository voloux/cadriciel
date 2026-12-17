import type { RichTextBlock } from "@voloux/ui/core";

import type { RichTextInputTheme } from "./rich_text_input_theme.js";

export interface RichTextBlockViewProps {
  readonly block: RichTextBlock;
  readonly index: number;
  readonly number: number;
  readonly theme: RichTextInputTheme;
  readonly editable: boolean;
  readonly isFirst: boolean;
  readonly onToggleTask: (index: number) => void;
}
