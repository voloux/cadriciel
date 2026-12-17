import { err, ok, transientFault } from "../../result-pipeline/index.js";

import type { AdapterCapabilities, BrokerPort, OutboxMessageRecord } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class InMemoryBrokerAdapter implements BrokerPort {
  readonly name: string;
  readonly capabilities: AdapterCapabilities = Object.freeze({ fifoQueues: true, outboxCdc: true });

  readonly #subscribers = new Map<
    string,
    Set<(message: OutboxMessageRecord) => Promise<Result<void, PlatformFault>>>
  >();
  readonly #published: OutboxMessageRecord[] = [];
  readonly #dlq: Array<{ readonly message: OutboxMessageRecord; readonly reason: string }> = [];
  #paused = false;

  constructor(name = "in-memory-broker") {
    this.name = name;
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
    this.#published.push(cloned);
    if (this.#paused) {
      return ok(undefined);
    }
    const handlers = this.#subscribers.get(message.topic);
    if (handlers === undefined || handlers.size === 0) {
      return ok(undefined);
    }
    const outcomes = await Promise.all([...handlers].map(async (handler) => handler(cloned)));
    for (const outcome of outcomes) {
      if (!outcome.ok) {
        return err(outcome.error);
      }
    }
    return ok(undefined);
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
    const idx = this.#dlq.findIndex((entry) => entry.message.id === messageId);
    if (idx === -1) {
      return ok(false);
    }
    const entry = this.#dlq[idx];
    if (entry === undefined) {
      return ok(false);
    }
    const pubRes = await this.publish({ ...entry.message, status: "pending", attempts: 0 });
    if (!pubRes.ok) {
      return err(pubRes.error);
    }
    this.#dlq.splice(idx, 1);
    return ok(true);
  }

  pauseConsumption(): void {
    this.#paused = true;
  }

  resumeConsumption(): void {
    this.#paused = false;
  }

  getPublishedMessages(topic?: string): readonly OutboxMessageRecord[] {
    return this.#published.filter((msg) => topic === undefined || msg.topic === topic);
  }

  async dispose(): Promise<void> {
    await Promise.resolve();
    this.#paused = true;
    this.#subscribers.clear();
  }
}
