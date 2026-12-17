import { PqcRuntimeInspector } from "../../crypto/index.js";
import { err, transientFault, validationFault } from "../../result-pipeline/index.js";
import { InMemoryBrokerAdapter } from "./in_memory_broker_adapter.js";

import type { AdapterCapabilities, OutboxMessageRecord } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { NatsBrokerConfig } from "../types/nats_broker_config.js";

export class NatsBrokerAdapter extends InMemoryBrokerAdapter {
  override readonly capabilities: AdapterCapabilities = Object.freeze({
    fifoQueues: true,
    outboxCdc: true,
    tls13HybridPqc: true,
  });

  readonly #config: NatsBrokerConfig;
  readonly #subjectPrefix: string;
  readonly #inFlight = new Set<Promise<unknown>>();
  #draining = false;

  constructor(config: NatsBrokerConfig) {
    super("nats-jetstream");
    if (config.tls !== undefined) {
      const tlsIssues = PqcRuntimeInspector.validateTlsPolicy({
        ...(config.tls.minVersion === undefined ? {} : { minVersion: config.tls.minVersion }),
        ...(config.tls.ecdhCurve === undefined ? {} : { ecdhCurve: config.tls.ecdhCurve }),
        ...(config.tls.keyExchangeGroups === undefined
          ? {}
          : { keyExchangeGroups: config.tls.keyExchangeGroups }),
      });
      if (tlsIssues.length > 0) {
        throw new Error(`Invalid NATS TLS configuration: ${tlsIssues.join(" ")}`);
      }
    }
    const rawPrefix = config.subjectPrefix ?? "";
    const normalizedPrefix = rawPrefix.endsWith(".") ? rawPrefix.slice(0, -1) : rawPrefix;
    if (
      normalizedPrefix.length > 0 &&
      !NatsBrokerAdapter.validateSubject(normalizedPrefix, { allowWildcards: false })
    ) {
      throw new TypeError(`Invalid NATS subjectPrefix "${rawPrefix}".`);
    }
    this.#config = config;
    this.#subjectPrefix = normalizedPrefix;
  }

  get config(): NatsBrokerConfig {
    return this.#config;
  }

  static validateSubject(
    subject: string,
    options?: { readonly allowWildcards?: boolean },
  ): boolean {
    if (subject.length === 0) {
      return false;
    }
    for (let i = 0; i < subject.length; i += 1) {
      const code = subject.charCodeAt(i);
      if (code <= 32 || code === 127) {
        return false;
      }
    }
    const tokens = subject.split(".");
    const allowWildcards = options?.allowWildcards === true;
    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i];
      if (token === undefined || token.length === 0) {
        return false;
      }
      if (token === "*") {
        if (!allowWildcards) {
          return false;
        }
        continue;
      }
      if (token === ">") {
        if (!allowWildcards || i !== tokens.length - 1) {
          return false;
        }
        continue;
      }
      if (token.includes("*") || token.includes(">")) {
        return false;
      }
    }
    return true;
  }

  override async publish(message: OutboxMessageRecord): Promise<Result<void, PlatformFault>> {
    if (this.#draining) {
      return err(
        transientFault("BROKER_DRAINING", "NATS broker is draining and rejecting publishes."),
      );
    }
    if (!NatsBrokerAdapter.validateSubject(message.topic, { allowWildcards: false })) {
      return err(
        validationFault(
          [
            {
              path: "topic",
              code: "INVALID_NATS_SUBJECT",
              message: `Invalid NATS publish subject "${message.topic}".`,
            },
          ],
          "Invalid NATS publish subject.",
        ),
      );
    }
    const effectiveMessage: OutboxMessageRecord =
      this.#subjectPrefix.length === 0
        ? message
        : { ...message, topic: this.#prefixSubject(message.topic) };
    const task = super.publish(effectiveMessage);
    this.#inFlight.add(task);
    try {
      return await task;
    } finally {
      this.#inFlight.delete(task);
    }
  }

  override subscribe(
    topic: string,
    handler: (message: OutboxMessageRecord) => Promise<Result<void, PlatformFault>>,
  ): () => void {
    if (!NatsBrokerAdapter.validateSubject(topic, { allowWildcards: true })) {
      throw new TypeError(`Invalid NATS subscribe subject "${topic}".`);
    }
    return super.subscribe(this.#prefixSubject(topic), handler);
  }

  override async publishToDlq(
    message: OutboxMessageRecord,
    reason: string,
  ): Promise<Result<void, PlatformFault>> {
    if (!NatsBrokerAdapter.validateSubject(message.topic, { allowWildcards: false })) {
      return err(
        validationFault(
          [
            {
              path: "topic",
              code: "INVALID_NATS_SUBJECT",
              message: `Invalid NATS subject "${message.topic}".`,
            },
          ],
          "Invalid NATS subject.",
        ),
      );
    }
    return super.publishToDlq(message, reason);
  }

  override getPublishedMessages(topic?: string): readonly OutboxMessageRecord[] {
    return super.getPublishedMessages(topic === undefined ? undefined : this.#prefixSubject(topic));
  }

  async drain(graceMs = 5000): Promise<void> {
    this.#draining = true;
    const pending = [...this.#inFlight];
    if (pending.length > 0 && Number.isFinite(graceMs) && graceMs > 0) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, graceMs);
        timer.unref();
      });
      await Promise.race([Promise.allSettled(pending), timeoutPromise]);
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
    this.pauseConsumption();
  }

  override async dispose(): Promise<void> {
    await this.drain();
    await super.dispose();
  }

  #prefixSubject(subject: string): string {
    return this.#subjectPrefix.length === 0 ? subject : `${this.#subjectPrefix}.${subject}`;
  }
}
