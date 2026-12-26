import type { BoxProps, PrimitiveStyle } from "@voloux/ui/primitives";

import type { DateParts } from "./date_parts.js";
import type { DatePickerKeyEvent } from "./date_picker_key_event.js";
import type { DateSegment } from "./date_segment.js";

export interface DatePickerSegmentedInputProps {
  readonly parts: DateParts;
  readonly locale: string;
  readonly disabled: boolean;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly ariaErrorMessage?: string | undefined;
  readonly ariaInvalid?: boolean | undefined;
  readonly ariaRequired?: boolean | undefined;
  readonly textColor: string;
  readonly mutedColor: string;
  readonly activeBg: string;
  readonly activeColor: string;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly borderRadius: number;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onFocus?: BoxProps["onFocus"];
  /** Also called when the focus moves from one part to another. */
  readonly onBlur?: BoxProps["onBlur"];
  /** `moveFocus` goes to the next or the previous part, if there is one. */
  readonly onSegmentKeyDown: (
    segment: DateSegment,
    event: DatePickerKeyEvent,
    moveFocus: (step: -1 | 1) => void,
  ) => void;
}
