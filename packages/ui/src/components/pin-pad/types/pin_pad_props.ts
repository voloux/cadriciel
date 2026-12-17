import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface PinPadProps {
  readonly length?: number | undefined;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly scrambled?: boolean | undefined;
  readonly scrambleSeed?: number | undefined;
  readonly showBiometric?: boolean | undefined;
  readonly biometricLabel?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onComplete?: ((value: string) => void) | undefined;
  readonly onBiometric?: (() => void) | undefined;
}
