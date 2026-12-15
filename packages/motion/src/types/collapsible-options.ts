export interface CollapsibleOptions {
  readonly open: boolean;
  readonly keepMounted?: boolean | undefined;
  readonly durationMs?: number | undefined;
  readonly forceAnimateInNonBrowser?: boolean | undefined;
}
