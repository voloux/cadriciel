import type { ToastItem } from "../types/toast-item.js";
import type { ToastQueueMachine } from "../types/toast-queue-machine.js";

export function createToastQueueMachine(options?: {
  readonly maxVisible?: number | undefined;
  readonly defaultDurationMs?: number | undefined;
}): ToastQueueMachine {
  const maxVisible = Math.max(1, Math.floor(options?.maxVisible ?? 3));
  const defaultDurationMs = Math.max(0, options?.defaultDurationMs ?? 4500);

  let queue: ToastItem[] = [];
  let paused = false;
  let counter = 0;

  function enqueue(input: {
    readonly id?: string | undefined;
    readonly title: string;
    readonly description?: string | undefined;
    readonly tone?: ToastItem["tone"] | undefined;
    readonly durationMs?: number | undefined;
    readonly timestampMs?: number | undefined;
  }): ToastItem {
    counter += 1;
    const tone = input.tone ?? "neutral";
    const durationMs = input.durationMs ?? (tone === "loading" ? Infinity : defaultDurationMs);
    const toast: ToastItem = {
      id: input.id ?? `toast-${String(counter)}`,
      title: input.title,
      description: input.description,
      tone,
      durationMs,
      remainingMs: durationMs,
      createdAtMs: input.timestampMs ?? 0,
    };
    queue = [toast, ...queue.filter((item) => item.id !== toast.id)];
    return toast;
  }

  function morph(
    id: string,
    patch: {
      readonly title?: string | undefined;
      readonly description?: string | undefined;
      readonly tone?: ToastItem["tone"] | undefined;
      readonly durationMs?: number | undefined;
    },
  ): ToastItem | null {
    let updated: ToastItem | null = null;
    queue = queue.map((item) => {
      if (item.id !== id) {
        return item;
      }
      const nextDuration =
        patch.durationMs ?? (patch.tone === "loading" ? Infinity : defaultDurationMs);
      updated = {
        ...item,
        title: patch.title ?? item.title,
        description: patch.description ?? item.description,
        tone: patch.tone ?? item.tone,
        durationMs: nextDuration,
        remainingMs: nextDuration,
      };
      return updated;
    });
    return updated;
  }

  async function trackPromise<T>(
    promise: Promise<T>,
    messages: {
      readonly loading: string;
      readonly success: string | ((value: T) => string);
      readonly error: string | ((reason: unknown) => string);
      readonly timestampMs?: number | undefined;
    },
  ): Promise<T> {
    const toast = enqueue({
      title: messages.loading,
      tone: "loading",
      durationMs: Infinity,
      timestampMs: messages.timestampMs,
    });
    try {
      const value = await promise;
      const successTitle =
        typeof messages.success === "function" ? messages.success(value) : messages.success;
      morph(toast.id, { title: successTitle, tone: "success", durationMs: defaultDurationMs });
      return value;
    } catch (error: unknown) {
      const errorTitle =
        typeof messages.error === "function" ? messages.error(error) : messages.error;
      morph(toast.id, { title: errorTitle, tone: "danger", durationMs: defaultDurationMs });
      throw error;
    }
  }

  function dismiss(id: string): void {
    queue = queue.filter((item) => item.id !== id);
  }

  function advanceTime(deltaMs: number): readonly ToastItem[] {
    if (paused || deltaMs <= 0) {
      return queue.slice(0, maxVisible);
    }
    const visibleIds = new Set(queue.slice(0, maxVisible).map((item) => item.id));
    const nextQueue: ToastItem[] = [];
    for (const item of queue) {
      if (!visibleIds.has(item.id) || !Number.isFinite(item.remainingMs)) {
        nextQueue.push(item);
        continue;
      }
      const nextRemaining = item.remainingMs - deltaMs;
      if (nextRemaining > 0) {
        nextQueue.push({ ...item, remainingMs: nextRemaining });
      }
    }
    queue = nextQueue;
    return queue.slice(0, maxVisible);
  }

  return {
    getVisibleToasts: () => queue.slice(0, maxVisible),
    getAllToasts: () => [...queue],
    isPaused: () => paused,
    enqueue,
    morph,
    trackPromise,
    dismiss,
    pause: () => {
      paused = true;
    },
    resume: () => {
      paused = false;
    },
    advanceTime,
  };
}
