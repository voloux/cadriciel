import type { SemanticTone } from "@voloux/ui/tokens";

import type { RadioGroupOption } from "./radio_group_option.js";
import type { RadioKeyEvent } from "./radio_key_event.js";

export interface RadioOptionItemProps {
  readonly option: RadioGroupOption;
  readonly isSelected: boolean;
  readonly isItemDisabled: boolean;
  readonly isTabTarget: boolean;
  readonly isHovered: boolean;
  readonly isPressed: boolean;
  readonly isFocused: boolean;
  readonly variant: "list" | "card";
  readonly tone: SemanticTone;
  readonly itemTestId: string | undefined;
  readonly reducedMotion: boolean;
  readonly focusRingShadow: string;
  readonly onBlur: () => void;
  readonly onFocus: () => void;
  readonly onHoverIn: () => void;
  readonly onHoverOut: () => void;
  readonly onKeyDown: (event: RadioKeyEvent) => void;
  readonly onPress: () => void;
  readonly onPressIn: () => void;
  readonly onPressOut: () => void;
  readonly setItemRef: (node: unknown) => void;
}
