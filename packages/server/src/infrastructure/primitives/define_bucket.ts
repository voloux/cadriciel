import { createResourceDefinition } from "./create_resource_definition.js";

import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineBucket(
  name: string,
  config: {
    readonly versioning?: boolean;
    readonly encryption?: { readonly profile: string };
    readonly lifecycle?: { readonly deleteAfterDays: number };
    readonly maxObjectBytes?: number;
  },
): ResourceDefinition<"bucket", typeof config> {
  return createResourceDefinition("bucket", name, config);
}
