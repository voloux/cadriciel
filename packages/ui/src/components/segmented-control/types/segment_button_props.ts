import type { ReactNode } from "react";

import type { SegmentKeyEvent } from "./segment_key_event.js";
import type { SegmentedControlOption } from "./segmented_control_option.js";

export interface SegmentButtonProps {
  readonly option: SegmentedControlOption;
  readonly isSelected: boolean;
  readonly isItemDisabled: boolean;
  /** Whether the segment fades itself. In a disabled control the whole track fades instead. */
  readonly isFaded: boolean;
  readonly isTabTarget: boolean;
  readonly isHovered: boolean;
  readonly isPressed: boolean;
  readonly isFocused: boolean;
  readonly itemHeight: number;
  readonly paddingInline: number;
  /** The mark of the selected segment, as long as it does not slide in the track. */
  readonly pill: ReactNode;
  readonly innerRadius: number;
  readonly itemBg: string;
  readonly textColor: string;
  readonly focusRingShadow: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  /** The longest word of all labels, which every segment without an icon keeps room for. */
  readonly longestWord: string;
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onBlur: () => void;
  readonly onFocus: () => void;
  readonly onHoverIn: () => void;
  readonly onHoverOut: () => void;
  readonly onKeyDown: (event: SegmentKeyEvent) => void;
  readonly onPress: () => void;
  readonly onPressIn: () => void;
  readonly onPressOut: () => void;
  readonly setItemRef: (node: unknown) => void;
}
