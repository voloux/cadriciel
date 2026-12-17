import { InMemoryCacheAdapter } from "../adapters/in_memory_cache_adapter.js";

import type { ClockPort } from "../../domain/index.js";

export function inMemoryCache(clock?: ClockPort): InMemoryCacheAdapter {
  return new InMemoryCacheAdapter(clock);
}
