import { ok } from "../../result-pipeline/index.js";

import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class InboxDeduplicator {
  readonly #processedIds = new Set<string>();

  async processOnce<TValue>(
    eventId: string,
    handler: () => Promise<Result<TValue, PlatformFault>>,
  ): Promise<Result<{ readonly deduplicated: boolean; readonly value?: TValue }, PlatformFault>> {
    if (this.#processedIds.has(eventId)) {
      return ok({ deduplicated: true });
    }
    const result = await handler();
    if (!result.ok) {
      return result;
    }
    this.#processedIds.add(eventId);
    return ok({ deduplicated: false, value: result.value });
  }

  hasProcessed(eventId: string): boolean {
    return this.#processedIds.has(eventId);
  }
}
