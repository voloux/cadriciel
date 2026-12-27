import { ToastQueueController } from "@voloux/ui/core";

import { ToastModel } from "../models/toast_model.js";

import type { ToastItem, ToastQueueOptions } from "@voloux/ui/core";
import type { BootstrapIconName } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ToastEntry } from "../types/toast_entry.js";
import type { ToastVisibleQueue } from "../types/toast_visible_queue.js";

export class ToastController extends ToastQueueController {
  static readonly SINGLE_TOAST_ID = ToastModel.SINGLE_TOAST_ID;

  readonly #toastModel: ToastModel;

  constructor(modelOrOptions?: ToastModel | ToastQueueOptions) {
    const model =
      modelOrOptions instanceof ToastModel ? modelOrOptions : new ToastModel(modelOrOptions);
    super(model);
    this.#toastModel = model;
  }

  static mapToneToSurfaceTone(tone: ToastItem["tone"]): SemanticTone {
    if (tone === "loading") {
      return "info";
    }
    return tone;
  }

  static resolveToastIcon(tone: ToastItem["tone"]): BootstrapIconName {
    if (tone === "success") {
      return "check-circle";
    }
    if (tone === "warning") {
      return "exclamation-triangle";
    }
    if (tone === "danger") {
      return "exclamation-circle";
    }
    if (tone === "loading") {
      return "arrow-clockwise";
    }
    return "info-circle";
  }

  /** Changes with everything that people would have to read again. */
  static describeContent({ title, description, tone, durationMs }: ToastItem): string {
    return JSON.stringify([title, description, tone, String(durationMs)]);
  }

  static buildVisibleQueue(
    sourceEntries: readonly ToastEntry[],
    dismissedIds: readonly string[],
    maxVisible: number,
    defaultDurationMs: number,
  ): ToastVisibleQueue {
    const queue = new ToastController({ maxVisible, defaultDurationMs });
    const entryMap = new Map<string, ToastEntry>();
    // Deduplicate by id, keeping the latest occurrence of each id.
    const deduped: ToastEntry[] = [];
    const seenIds = new Set<string>();
    for (let index = sourceEntries.length - 1; index >= 0; index -= 1) {
      const entry = sourceEntries[index];
      if (entry === undefined || dismissedIds.includes(entry.id) || seenIds.has(entry.id)) {
        continue;
      }
      seenIds.add(entry.id);
      deduped.push(entry);
    }
    for (const entry of deduped) {
      entryMap.set(entry.id, entry);
      queue.enqueue({
        id: entry.id,
        title: entry.title,
        description: entry.description,
        tone: entry.tone ?? "neutral",
        durationMs: entry.durationMs,
      });
    }
    return { visible: queue.getVisibleToasts(), entryMap };
  }

  syncPaused(paused: boolean): void {
    this.#toastModel.syncPaused(paused);
  }
}
