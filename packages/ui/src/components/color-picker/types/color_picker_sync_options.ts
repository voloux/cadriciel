export interface ColorPickerSyncOptions {
  readonly controlled: boolean;
  readonly value?: string | undefined;
  readonly fallbackHex: string;
  readonly showAlpha: boolean;
  readonly disabled: boolean;
  readonly contrastBackground: string;
  readonly contrastMode: "standard" | "high" | "apca-strict";
  readonly onChange?: ((hex: string) => void) | undefined;
}
