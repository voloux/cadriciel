import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { SelectOptionGroup } from "./select-option-group.js";
import type { SelectOption } from "./select-option.js";

export interface SelectProps {
  readonly options: ReadonlyArray<SelectOption | SelectOptionGroup>;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly placeholder?: string | undefined;
  readonly searchable?: boolean | undefined;
  readonly searchPlaceholder?: string | undefined;
  readonly emptyText?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly size?: "sm" | "md" | "lg" | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
