import type { PullPointerEvent } from "./pull_pointer_event.js";

export interface PullToRefreshHandlers {
  readonly onPointerDown: (event: PullPointerEvent) => void;
  readonly onPointerMove: (event: PullPointerEvent) => void;
  readonly onPointerUp: (event: PullPointerEvent) => void;
  readonly onPointerCancel: (event: PullPointerEvent) => void;
}
