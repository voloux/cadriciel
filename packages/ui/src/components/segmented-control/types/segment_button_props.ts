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
  readonly innerRadius: number;
  readonly itemBg: string;
  readonly textColor: string;
  readonly focusRingShadow: string;
  readonly fontSize: number;
  readonly lineHeight: number;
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
