import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface ColorPickerProps {
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((hex: string) => void) | undefined;
  readonly swatches?: readonly string[] | undefined;
  readonly contrastBackground?: string | undefined;
  readonly showAlpha?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
