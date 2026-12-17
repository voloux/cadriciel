import type { ToastItem } from "./toast_item.js";

export interface ToastQueueState {
  readonly toasts: readonly ToastItem[];
  readonly visibleToasts: readonly ToastItem[];
  readonly paused: boolean;
}
