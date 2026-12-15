import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface FormFieldProps {
  readonly fieldId?: string | undefined;
  readonly label?: string | undefined;
  readonly required?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
  readonly characterCount?: number | undefined;
  readonly maxCharacters?: number | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
