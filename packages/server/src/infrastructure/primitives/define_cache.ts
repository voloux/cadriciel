import { createResourceDefinition } from "./create_resource_definition.js";

import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineCache(
  name: string,
  config: {
    readonly evictionPolicy?: "allkeys-lru" | "volatile-lru" | "noeviction";
    readonly clustered?: boolean;
    readonly distributedLocks?: boolean;
  },
): ResourceDefinition<"cache", typeof config> {
  return createResourceDefinition("cache", name, config);
}
