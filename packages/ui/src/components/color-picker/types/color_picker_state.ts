import type { ColorChannels } from "./color_channels.js";
import type { ColorDragChannel } from "./color_drag_channel.js";
import type { ColorFocusableControl } from "./color_focusable_control.js";

export interface ColorPickerState extends ColorChannels {
  readonly currentHex: string;
  readonly hexDraft: string;
  readonly hexFocused: boolean;
  readonly hexFocusVisible: boolean;
  readonly draggingChannel: ColorDragChannel | null;
  readonly focusedControl: ColorFocusableControl | null;
  readonly focusedSwatchIndex: number | null;
  readonly disabled: boolean;
  readonly showAlpha: boolean;
  readonly pureHueHex: string;
  readonly opaqueCurrentHex: string;
  readonly contrastWcagRatio: number;
  readonly contrastApcaLc: number;
  readonly contrastRating: string;
}
