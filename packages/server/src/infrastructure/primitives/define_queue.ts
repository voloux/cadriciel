import { createResourceDefinition } from "./create_resource_definition.js";

import type { AnySchemaNode } from "../../schema-engine/index.js";
import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineQueue(
  name: string,
  config: {
    readonly fifo?: boolean;
    readonly visibilityTimeoutSeconds?: number;
    readonly maxAttempts?: number;
    readonly deadLetterQueue?: boolean;
    readonly payloadSchema?: AnySchemaNode;
  },
): ResourceDefinition<"queue", typeof config> {
  return createResourceDefinition("queue", name, config, config.payloadSchema);
}
