import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface OtpInputProps {
  readonly length?: number | undefined;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly alphanumeric?: boolean | undefined;
  readonly masked?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onComplete?: ((value: string) => void) | undefined;
}
