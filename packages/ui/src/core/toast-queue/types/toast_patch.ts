import type { ToastItem } from "./toast_item.js";

export interface ToastPatch {
  readonly title?: string | undefined;
  readonly description?: string | undefined;
  readonly tone?: ToastItem["tone"] | undefined;
  readonly durationMs?: number | undefined;
}
