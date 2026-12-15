import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ComboboxOption } from "./combobox-option.js";

export interface ComboboxProps {
  readonly options: readonly ComboboxOption[];
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly creatable?: boolean | undefined;
  readonly onCreateOption?: ((query: string) => void) | undefined;
  readonly loading?: boolean | undefined;
  readonly emptyMessage?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
