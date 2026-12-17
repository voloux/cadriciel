import { createResourceDefinition } from "./create_resource_definition.js";

import type { AnySchemaNode } from "../../schema-engine/index.js";
import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineTopic(
  name: string,
  config: {
    readonly ordering?: "per-key" | "unordered";
    readonly retentionHours?: number;
    readonly schema?: AnySchemaNode;
  },
): ResourceDefinition<"topic", typeof config> {
  return createResourceDefinition("topic", name, config, config.schema);
}
