import type { ToastItem } from "./toast-item.js";

export interface ToastQueueMachine {
  readonly getVisibleToasts: () => readonly ToastItem[];
  readonly getAllToasts: () => readonly ToastItem[];
  readonly isPaused: () => boolean;
  readonly enqueue: (input: {
    readonly id?: string | undefined;
    readonly title: string;
    readonly description?: string | undefined;
    readonly tone?: ToastItem["tone"] | undefined;
    readonly durationMs?: number | undefined;
    readonly timestampMs?: number | undefined;
  }) => ToastItem;
  readonly morph: (
    id: string,
    patch: {
      readonly title?: string | undefined;
      readonly description?: string | undefined;
      readonly tone?: ToastItem["tone"] | undefined;
      readonly durationMs?: number | undefined;
    },
  ) => ToastItem | null;
  readonly trackPromise: <T>(
    promise: Promise<T>,
    messages: {
      readonly loading: string;
      readonly success: string | ((value: T) => string);
      readonly error: string | ((reason: unknown) => string);
      readonly timestampMs?: number | undefined;
    },
  ) => Promise<T>;
  readonly dismiss: (id: string) => void;
  readonly pause: () => void;
  readonly resume: () => void;
  readonly advanceTime: (deltaMs: number) => readonly ToastItem[];
}
