import { InMemoryBrokerAdapter } from "../adapters/in_memory_broker_adapter.js";

export function inMemoryBroker(): InMemoryBrokerAdapter {
  return new InMemoryBrokerAdapter();
}
