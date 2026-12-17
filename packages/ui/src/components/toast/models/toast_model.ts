import { ToastQueueModel } from "@voloux/ui/core";

export class ToastModel extends ToastQueueModel {
  static readonly SINGLE_TOAST_ID = "toast-single";

  syncPaused(paused: boolean): void {
    this.syncStateSilent((prev) => {
      if (prev.paused === paused) {
        return prev;
      }
      return { ...prev, paused };
    });
  }
}
