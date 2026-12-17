import { BaseController } from "../../mvc/index.js";
import { ToastQueueModel } from "../models/toast_queue_model.js";

import type { ToastEnqueueInput } from "../types/toast_enqueue_input.js";
import type { ToastItem } from "../types/toast_item.js";
import type { ToastPatch } from "../types/toast_patch.js";
import type { ToastPromiseMessages } from "../types/toast_promise_messages.js";
import type { ToastQueueOptions } from "../types/toast_queue_options.js";
import type { ToastQueueState } from "../types/toast_queue_state.js";

export class ToastQueueController extends BaseController<ToastQueueState, ToastQueueModel> {
  constructor(modelOrOptions?: ToastQueueModel | ToastQueueOptions) {
    super(
      modelOrOptions instanceof ToastQueueModel
        ? modelOrOptions
        : new ToastQueueModel(modelOrOptions),
    );
  }

  getVisibleToasts(): readonly ToastItem[] {
    return this.model.getVisibleToasts();
  }

  getAllToasts(): readonly ToastItem[] {
    return this.model.getAllToasts();
  }

  isPaused(): boolean {
    return this.model.isPaused();
  }

  enqueue(input: ToastEnqueueInput): ToastItem {
    return this.model.enqueue(input);
  }

  morph(id: string, patch: ToastPatch): ToastItem | null {
    return this.model.morph(id, patch);
  }

  async trackPromise<T>(promise: Promise<T>, messages: ToastPromiseMessages<T>): Promise<T> {
    const toast = this.model.enqueue({
      title: messages.loading,
      tone: "loading",
      durationMs: Number.POSITIVE_INFINITY,
      timestampMs: messages.timestampMs,
    });
    const defaultDurationMs = this.model.getDefaultDurationMs();
    try {
      const value = await promise;
      const successTitle =
        typeof messages.success === "function" ? messages.success(value) : messages.success;
      this.model.morph(toast.id, {
        title: successTitle,
        tone: "success",
        durationMs: defaultDurationMs,
      });
      return value;
    } catch (error: unknown) {
      const errorTitle =
        typeof messages.error === "function" ? messages.error(error) : messages.error;
      this.model.morph(toast.id, {
        title: errorTitle,
        tone: "danger",
        durationMs: defaultDurationMs,
      });
      throw error;
    }
  }

  dismiss(id: string): void {
    this.model.dismiss(id);
  }

  pause(): void {
    this.model.pause();
  }

  resume(): void {
    this.model.resume();
  }

  advanceTime(deltaMs: number): readonly ToastItem[] {
    return this.model.advanceTime(deltaMs);
  }
}
