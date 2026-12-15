import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { CheckboxGroupOption } from "./checkbox-group-option.js";

export interface CheckboxGroupProps {
  readonly options: readonly CheckboxGroupOption[];
  readonly value?: readonly string[] | undefined;
  readonly defaultValue?: readonly string[] | undefined;
  readonly onChange?: ((values: readonly string[]) => void) | undefined;
  readonly label?: ReactNode | undefined;
  readonly description?: ReactNode | undefined;
  readonly selectAllLabel?: ReactNode | undefined;
  readonly variant?: "list" | "card" | undefined;
  readonly orientation?: "vertical" | "horizontal" | undefined;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly disabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
