import type { OpenChangeDetails } from "@voloux/ui/core";

export interface HoverCardDisclosureOptions {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly openDelayMs: number;
  readonly closeDelayMs: number;
  readonly disabled: boolean;
}
