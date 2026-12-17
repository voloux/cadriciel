import type { ReactNode } from "react";

export interface TooltipGroupProps {
  /** Hover intent delay for the first tooltip in the group (ms). Defaults to config (`400`). */
  readonly warmupDelayMs?: number | undefined;
  /** Grace window after closing a tooltip during which sibling tooltips open in 0 ms (`300`). */
  readonly cooldownMs?: number | undefined;
  readonly children?: ReactNode | undefined;
}
