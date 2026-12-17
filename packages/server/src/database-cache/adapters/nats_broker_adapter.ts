import { InMemoryBrokerAdapter } from "./in_memory_broker_adapter.js";

import type { AdapterCapabilities } from "../../ports/index.js";
import type { NatsBrokerConfig } from "../types/nats_broker_config.js";

export class NatsBrokerAdapter extends InMemoryBrokerAdapter {
  override readonly capabilities: AdapterCapabilities = Object.freeze({
    fifoQueues: true,
    outboxCdc: true,
    tls13HybridPqc: true,
  });

  readonly #config: NatsBrokerConfig;

  constructor(config: NatsBrokerConfig) {
    super("nats-jetstream");
    this.#config = config;
  }

  get config(): NatsBrokerConfig {
    return this.#config;
  }
}
