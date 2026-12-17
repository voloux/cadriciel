export interface RangeSliderSyncOptions {
  readonly controlled: boolean;
  readonly value?: readonly [number, number] | undefined;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly minGap: number;
  readonly disabled: boolean;
  readonly onChange?: ((value: readonly [number, number]) => void) | undefined;
}
