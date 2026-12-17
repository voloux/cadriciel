import type { OklchColor } from "@voloux/ui/tokens";

import type { ColorDragChannel } from "./color_drag_channel.js";
import type { ColorFocusableControl } from "./color_focusable_control.js";
import type { ColorHsv } from "./color_hsv.js";

export interface ColorPickerState {
  readonly currentHex: string;
  readonly hexDraft: string;
  readonly hexFocused: boolean;
  readonly hexFocusVisible: boolean;
  readonly draggingChannel: ColorDragChannel | null;
  readonly focusedControl: ColorFocusableControl | null;
  readonly focusedSwatchIndex: number | null;
  readonly disabled: boolean;
  readonly showAlpha: boolean;
  readonly oklch: OklchColor;
  readonly hsv: ColorHsv;
  readonly planeHue: number;
  readonly pureHueHex: string;
  readonly opaqueCurrentHex: string;
  readonly contrastWcagRatio: number;
  readonly contrastApcaLc: number;
  readonly contrastRating: string;
}
