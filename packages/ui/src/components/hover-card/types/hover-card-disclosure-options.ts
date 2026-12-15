export interface HoverCardDisclosureOptions {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
  readonly openDelayMs: number;
  readonly closeDelayMs: number;
  readonly disabled: boolean;
}
