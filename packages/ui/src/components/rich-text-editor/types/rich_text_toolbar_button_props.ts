import type { Ref } from "react";

import type { RichTextToolbarAction } from "./rich_text_toolbar_action.js";

export interface RichTextToolbarButtonProps {
  readonly action: RichTextToolbarAction;
  readonly label: string;
  readonly active: boolean;
  readonly enabled: boolean;
  /** Whether the button fades itself. In a disabled editor the whole editor fades instead. */
  readonly faded: boolean;
  readonly hovered: boolean;
  readonly pressed: boolean;
  readonly focusable: boolean;
  readonly reducedMotion: boolean;
  readonly buttonRef: Ref<unknown>;
  readonly onPress: () => void;
  readonly onFocus: () => void;
  readonly onHoverChange: (hovered: boolean) => void;
  readonly onPressChange: (pressed: boolean) => void;
  readonly testId?: string | undefined;
}
