import { InMemorySearchAdapter } from "../adapters/in_memory_search_adapter.js";

export function inMemorySearch(): InMemorySearchAdapter {
  return new InMemorySearchAdapter();
}
