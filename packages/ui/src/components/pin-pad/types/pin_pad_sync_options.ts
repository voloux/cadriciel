export interface PinPadSyncOptions {
  readonly controlled: boolean;
  readonly value?: string | undefined;
  readonly length: number;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onComplete?: ((value: string) => void) | undefined;
  readonly onBiometric?: (() => void) | undefined;
}
