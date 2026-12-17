export interface SliderSyncOptions {
  readonly controlled: boolean;
  readonly value?: number | undefined;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly disabled: boolean;
  readonly onChange?: ((value: number) => void) | undefined;
}
