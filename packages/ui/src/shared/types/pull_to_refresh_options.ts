export interface PullToRefreshOptions {
  readonly enabled?: boolean | undefined;
  readonly refreshing?: boolean | undefined;
  readonly thresholdPx?: number | undefined;
  readonly isAtTop: () => boolean;
  readonly onRefresh?: (() => void) | undefined;
}
