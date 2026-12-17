import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { MultiSelectOption } from "./multi_select_option.js";

export interface MultiSelectProps {
  readonly options: readonly MultiSelectOption[];
  readonly value?: readonly string[] | undefined;
  readonly defaultValue?: readonly string[] | undefined;
  readonly onChange?: ((values: readonly string[]) => void) | undefined;
  readonly onLoadOptions?:
    | ((query: string, signal: AbortSignal) => Promise<readonly MultiSelectOption[]>)
    | undefined;
  readonly debounceMs?: number | undefined;
  readonly creatable?: boolean | undefined;
  readonly onCreateOption?: ((query: string) => void) | undefined;
  readonly loading?: boolean | undefined;
  readonly loadingSlot?: ReactNode | undefined;
  readonly emptySlot?: ReactNode | undefined;
  readonly errorSlot?: ((error: unknown, retry: () => void) => ReactNode) | undefined;
  readonly placeholder?: string | undefined;
  readonly searchPlaceholder?: string | undefined;
  readonly searchable?: boolean | undefined;
  readonly maxVisibleChips?: number | undefined;
  readonly selectAllLabel?: string | undefined;
  readonly clearLabel?: string | undefined;
  readonly emptyText?: string | undefined;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly disabled?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
