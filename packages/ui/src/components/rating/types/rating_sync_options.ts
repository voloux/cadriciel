export interface RatingSyncOptions {
  readonly controlled: boolean;
  readonly value?: number | undefined;
  readonly max: number;
  readonly allowHalf: boolean;
  readonly readOnly: boolean;
  readonly disabled: boolean;
  readonly onChange?: ((value: number) => void) | undefined;
}
