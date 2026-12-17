import { NatsBrokerAdapter } from "../adapters/nats_broker_adapter.js";

import type { NatsBrokerConfig } from "../types/nats_broker_config.js";

export function natsBrokerAdapter(config: NatsBrokerConfig): NatsBrokerAdapter {
  return new NatsBrokerAdapter(config);
}
