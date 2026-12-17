import { createResourceDefinition } from "./create_resource_definition.js";

import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineWorkflow(
  name: string,
  config: {
    readonly durableState?: boolean;
    readonly maxDurationSeconds?: number;
    readonly compensationTimeoutSeconds?: number;
  },
): ResourceDefinition<"workflow", typeof config> {
  return createResourceDefinition("workflow", name, config);
}
