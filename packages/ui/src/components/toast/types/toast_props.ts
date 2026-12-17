import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ToastEntry } from "./toast_entry.js";
import type { ToastPosition } from "./toast_position.js";

export interface ToastProps {
  readonly items?: readonly ToastEntry[] | undefined;
  readonly title?: string | undefined;
  readonly description?: string | undefined;
  readonly tone?: SemanticTone | "loading" | undefined;
  readonly position?: ToastPosition | undefined;
  readonly stacked?: boolean | undefined;
  readonly hotkey?: string | undefined;
  readonly maxVisible?: number | undefined;
  readonly defaultDurationMs?: number | undefined;
  readonly actionLabel?: string | undefined;
  readonly onAction?: ((id: string) => void) | undefined;
  readonly dismissible?: boolean | undefined;
  readonly onDismiss?: ((id: string) => void) | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
