import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";

export interface SearchInputProps {
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onSearch?: ((query: string) => void) | undefined;
  readonly onClear?: (() => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
  readonly placeholder?: string | undefined;
  readonly shortcutHint?: string | undefined;
  readonly showShortcutBadge?: boolean | undefined;
  readonly recentQueries?: readonly string[] | undefined;
  readonly disabled?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly shape?: "rounded" | "pill" | "sharp" | undefined;
  readonly name?: string | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
