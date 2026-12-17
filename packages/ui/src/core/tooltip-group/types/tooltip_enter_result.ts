export interface TooltipEnterResult {
  readonly activeId: string | null;
  readonly openImmediately: boolean;
  readonly delayMs: number;
}
