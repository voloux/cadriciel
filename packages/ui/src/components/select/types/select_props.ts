import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { SelectOption } from "./select_option.js";
import type { SelectOptionGroup } from "./select_option_group.js";

export interface SelectProps<TValue extends string = string> {
  readonly options: ReadonlyArray<SelectOption<TValue> | SelectOptionGroup<TValue>>;
  readonly value?: TValue | undefined;
  readonly defaultValue?: TValue | undefined;
  readonly onChange?: ((value: TValue) => void) | undefined;
  readonly placeholder?: string | undefined;
  readonly searchable?: boolean | undefined;
  readonly searchPlaceholder?: string | undefined;
  readonly emptyText?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly name?: string | undefined;
  readonly nativeProgressive?: boolean | undefined;
  readonly size?: "sm" | "md" | "lg" | undefined;
  readonly shape?: "rounded" | "pill" | "sharp" | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
