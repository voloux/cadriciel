import type { ToastItem } from "@voloux/ui/core";

import type { ToastEntry } from "./toast_entry.js";

export interface ToastVisibleQueue {
  readonly visible: readonly ToastItem[];
  readonly entryMap: Map<string, ToastEntry>;
}
