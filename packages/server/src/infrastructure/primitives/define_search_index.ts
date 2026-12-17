import { createResourceDefinition } from "./create_resource_definition.js";

import type { ConsistencyTier } from "../../ports/index.js";
import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineSearchIndex(
  name: string,
  config: {
    readonly analyzers?: readonly string[];
    readonly vectorDimensions?: number;
    readonly consistency?: ConsistencyTier;
  },
): ResourceDefinition<"searchIndex", typeof config> {
  return createResourceDefinition("searchIndex", name, config);
}
