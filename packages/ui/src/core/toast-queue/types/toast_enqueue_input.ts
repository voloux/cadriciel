import type { ToastItem } from "./toast_item.js";

export interface ToastEnqueueInput {
  readonly id?: string | undefined;
  readonly title: string;
  readonly description?: string | undefined;
  readonly tone?: ToastItem["tone"] | undefined;
  readonly durationMs?: number | undefined;
  readonly timestampMs?: number | undefined;
}
