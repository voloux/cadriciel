import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { RadioGroupOption } from "./radio_group_option.js";

export interface RadioGroupProps<TValue extends string = string> {
  readonly options: ReadonlyArray<RadioGroupOption<TValue>>;
  readonly value?: TValue | undefined;
  readonly defaultValue?: TValue | undefined;
  readonly onChange?: ((value: TValue) => void) | undefined;
  readonly label?: ReactNode | undefined;
  readonly orientation?: "horizontal" | "vertical" | undefined;
  readonly variant?: "list" | "card" | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly disabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
