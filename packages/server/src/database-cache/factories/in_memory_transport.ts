import { InMemoryTransportAdapter } from "../adapters/in_memory_transport_adapter.js";

export function inMemoryTransport(): InMemoryTransportAdapter {
  return new InMemoryTransportAdapter();
}
