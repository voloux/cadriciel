import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ComboboxOption } from "./combobox_option.js";

export interface ComboboxProps {
  readonly options: readonly ComboboxOption[];
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onLoadOptions?:
    | ((query: string, signal: AbortSignal) => Promise<readonly ComboboxOption[]>)
    | undefined;
  readonly debounceMs?: number | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly creatable?: boolean | undefined;
  readonly onCreateOption?: ((query: string) => void) | undefined;
  readonly loading?: boolean | undefined;
  readonly shape?: "rounded" | "pill" | "sharp" | undefined;
  readonly emptyMessage?: string | undefined;
  readonly loadingSlot?: ReactNode | undefined;
  readonly emptySlot?: ReactNode | undefined;
  readonly errorSlot?: ((error: unknown, retry: () => void) => ReactNode) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
