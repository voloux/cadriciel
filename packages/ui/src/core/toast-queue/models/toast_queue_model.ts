import { BaseModel } from "../../mvc/index.js";

import type { ToastEnqueueInput } from "../types/toast_enqueue_input.js";
import type { ToastItem } from "../types/toast_item.js";
import type { ToastPatch } from "../types/toast_patch.js";
import type { ToastQueueOptions } from "../types/toast_queue_options.js";
import type { ToastQueueState } from "../types/toast_queue_state.js";

export class ToastQueueModel extends BaseModel<ToastQueueState> {
  readonly #maxVisible: number;
  readonly #defaultDurationMs: number;
  #queue: ToastItem[] = [];
  #paused = false;
  #counter = 0;

  constructor(options?: ToastQueueOptions) {
    super({ toasts: [], visibleToasts: [], paused: false });
    this.#maxVisible = Math.max(1, Math.floor(options?.maxVisible ?? 3));
    this.#defaultDurationMs = Math.max(0, options?.defaultDurationMs ?? 4500);
  }

  getDefaultDurationMs(): number {
    return this.#defaultDurationMs;
  }

  getVisibleToasts(): readonly ToastItem[] {
    return this.#queue.slice(0, this.#maxVisible);
  }

  getAllToasts(): readonly ToastItem[] {
    return [...this.#queue];
  }

  isPaused(): boolean {
    return this.#paused;
  }

  enqueue(input: ToastEnqueueInput): ToastItem {
    this.#counter += 1;
    const tone = input.tone ?? "neutral";
    const durationMs =
      input.durationMs ?? (tone === "loading" ? Number.POSITIVE_INFINITY : this.#defaultDurationMs);
    const toast: ToastItem = {
      id: input.id ?? `toast-${String(this.#counter)}`,
      title: input.title,
      description: input.description,
      tone,
      durationMs,
      remainingMs: durationMs,
      createdAtMs: input.timestampMs ?? 0,
    };
    this.#queue = [toast, ...this.#queue.filter((item) => item.id !== toast.id)];
    this.#commit();
    return toast;
  }

  morph(id: string, patch: ToastPatch): ToastItem | null {
    let updated: ToastItem | null = null;
    const nextQueue: ToastItem[] = [];
    for (const item of this.#queue) {
      if (item.id !== id) {
        nextQueue.push(item);
        continue;
      }
      const nextTone = patch.tone ?? item.tone;
      let nextDuration = item.durationMs;
      if (patch.durationMs !== undefined) {
        nextDuration = patch.durationMs;
      } else if (nextTone === "loading") {
        nextDuration = Number.POSITIVE_INFINITY;
      } else if (nextTone !== item.tone) {
        nextDuration = this.#defaultDurationMs;
      }
      updated = {
        ...item,
        title: patch.title ?? item.title,
        description: patch.description ?? item.description,
        tone: nextTone,
        durationMs: nextDuration,
        remainingMs: nextDuration,
      };
      nextQueue.push(updated);
    }
    this.#queue = nextQueue;
    if (updated !== null) {
      this.#commit();
    }
    return updated;
  }

  dismiss(id: string): void {
    this.#queue = this.#queue.filter((item) => item.id !== id);
    this.#commit();
  }

  pause(): void {
    this.#paused = true;
    this.#commit();
  }

  resume(): void {
    this.#paused = false;
    this.#commit();
  }

  advanceTime(deltaMs: number): readonly ToastItem[] {
    if (this.#paused || deltaMs <= 0) {
      return this.#queue.slice(0, this.#maxVisible);
    }
    const visibleIds = new Set(this.#queue.slice(0, this.#maxVisible).map((item) => item.id));
    const nextQueue: ToastItem[] = [];
    for (const item of this.#queue) {
      if (!visibleIds.has(item.id) || !Number.isFinite(item.remainingMs)) {
        nextQueue.push(item);
        continue;
      }
      const nextRemaining = item.remainingMs - deltaMs;
      if (nextRemaining > 0) {
        nextQueue.push({ ...item, remainingMs: nextRemaining });
      }
    }
    this.#queue = nextQueue;
    this.#commit();
    return this.#queue.slice(0, this.#maxVisible);
  }

  #commit(): void {
    this.setState({
      toasts: [...this.#queue],
      visibleToasts: this.#queue.slice(0, this.#maxVisible),
      paused: this.#paused,
    });
  }
}
