import type { SwipeDirection } from "@voloux/ui/primitives";

import type { PullToRefreshHandlers } from "./pull_to_refresh_handlers.js";

export interface PullToRefreshResult {
  readonly pullDistance: number;
  readonly progress: number;
  readonly isPulling: boolean;
  readonly isReady: boolean;
  readonly handlers: PullToRefreshHandlers;
  /** For the `swipeDirections` of the `Box` with the handlers. */
  readonly swipeDirections: readonly SwipeDirection[] | undefined;
}
