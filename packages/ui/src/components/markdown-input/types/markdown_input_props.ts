import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { MarkdownInputMode } from "./markdown_input_mode.js";

export interface MarkdownInputProps {
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly mode?: MarkdownInputMode | undefined;
  readonly defaultMode?: MarkdownInputMode | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onModeChange?: ((mode: MarkdownInputMode) => void) | undefined;
  readonly maxLength?: number | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly rows?: number | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
