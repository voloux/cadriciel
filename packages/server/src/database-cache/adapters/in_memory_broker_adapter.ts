import { err, internalFault, ok, transientFault } from "../../result-pipeline/index.js";

import type { AdapterCapabilities, BrokerPort, OutboxMessageRecord } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class InMemoryBrokerAdapter implements BrokerPort {
  readonly name: string;
  readonly capabilities: AdapterCapabilities = Object.freeze({ fifoQueues: true, outboxCdc: true });

  readonly #maxPublishedHistory: number;
  readonly #subscribers = new Map<
    string,
    Set<(message: OutboxMessageRecord) => Promise<Result<void, PlatformFault>>>
  >();
  readonly #published: OutboxMessageRecord[] = [];
  readonly #pausedBuffer: OutboxMessageRecord[] = [];
  readonly #dlq: Array<{ readonly message: OutboxMessageRecord; readonly reason: string }> = [];
  #paused = false;

  constructor(name = "in-memory-broker", maxPublishedHistory = 10_000) {
    this.name = name;
    this.#maxPublishedHistory =
      Number.isFinite(maxPublishedHistory) && maxPublishedHistory > 0
        ? Math.floor(maxPublishedHistory)
        : 10_000;
  }

  async ping(signal?: AbortSignal): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    if (signal?.aborted === true) {
      return err(transientFault("BROKER_ABORTED", "Broker ping aborted."));
    }
    return ok(undefined);
  }

  async publish(message: OutboxMessageRecord): Promise<Result<void, PlatformFault>> {
    const cloned = structuredClone(message);
    this.#recordPublished(cloned);
    if (this.#paused) {
      this.#pausedBuffer.push(structuredClone(cloned));
      return ok(undefined);
    }
    return this.#deliverToSubscribers(cloned);
  }

  subscribe(
    topic: string,
    handler: (message: OutboxMessageRecord) => Promise<Result<void, PlatformFault>>,
  ): () => void {
    let set = this.#subscribers.get(topic);
    if (set === undefined) {
      set = new Set();
      this.#subscribers.set(topic, set);
    }
    set.add(handler);
    const targetSet = set;
    return () => {
      targetSet.delete(handler);
    };
  }

  async publishToDlq(
    message: OutboxMessageRecord,
    reason: string,
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    this.#dlq.push({ message: structuredClone(message), reason });
    return ok(undefined);
  }

  async getDlqMessages(
    topic?: string,
  ): Promise<Result<readonly OutboxMessageRecord[], PlatformFault>> {
    await Promise.resolve();
    const list = this.#dlq
      .filter((entry) => topic === undefined || entry.message.topic === topic)
      .map((entry) => structuredClone(entry.message));
    return ok(list);
  }

  async replayDlq(messageId: string): Promise<Result<boolean, PlatformFault>> {
    const entry = this.#dlq.find((item) => item.message.id === messageId);
    if (entry === undefined) {
      return ok(false);
    }
    const pubRes = await this.publish({
      ...structuredClone(entry.message),
      status: "pending",
      attempts: 0,
    });
    if (!pubRes.ok) {
      return err(pubRes.error);
    }
    const removeIdx = this.#dlq.findIndex((item) => item.message.id === messageId);
    if (removeIdx !== -1) {
      this.#dlq.splice(removeIdx, 1);
    }
    return ok(true);
  }

  pauseConsumption(): void {
    this.#paused = true;
  }

  resumeConsumption(): void {
    if (!this.#paused) {
      return;
    }
    this.#paused = false;
    const buffered = this.#pausedBuffer.splice(0);
    if (buffered.length === 0) {
      return;
    }
    void buffered.reduce<Promise<void>>(async (chain, msg) => {
      await chain;
      if (this.#paused) {
        this.#pausedBuffer.push(msg);
        return;
      }
      await this.#deliverToSubscribers(msg);
    }, Promise.resolve());
  }

  getPublishedMessages(topic?: string): readonly OutboxMessageRecord[] {
    return this.#published
      .filter((msg) => topic === undefined || msg.topic === topic)
      .map((msg) => structuredClone(msg));
  }

  async dispose(): Promise<void> {
    await Promise.resolve();
    this.#paused = true;
    this.#subscribers.clear();
    this.#published.length = 0;
    this.#pausedBuffer.length = 0;
    this.#dlq.length = 0;
  }

  #recordPublished(message: OutboxMessageRecord): void {
    if (this.#published.length >= this.#maxPublishedHistory) {
      this.#published.shift();
    }
    this.#published.push(structuredClone(message));
  }

  async #deliverToSubscribers(message: OutboxMessageRecord): Promise<Result<void, PlatformFault>> {
    const handlers = this.#subscribers.get(message.topic);
    if (handlers === undefined || handlers.size === 0) {
      return ok(undefined);
    }
    const outcomes = await Promise.all(
      [...handlers].map(async (handler): Promise<Result<void, PlatformFault>> => {
        try {
          return await handler(structuredClone(message));
        } catch (error) {
          return err(
            internalFault(
              undefined,
              error instanceof Error ? error.message : "Broker subscriber threw an error.",
            ),
          );
        }
      }),
    );
    for (const outcome of outcomes) {
      if (!outcome.ok) {
        return err(outcome.error);
      }
    }
    return ok(undefined);
  }
}
