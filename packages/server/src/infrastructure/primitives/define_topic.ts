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
): ResourceDefinition<
  "topic",
  { readonly ordering?: "per-key" | "unordered"; readonly retentionHours?: number }
> {
  if (
    config.retentionHours !== undefined &&
    (!Number.isFinite(config.retentionHours) || config.retentionHours <= 0)
  ) {
    throw new RangeError(`Topic "${name}" retentionHours must be a finite number greater than 0.`);
  }
  const { schema: topicSchema, ...serializableConfig } = config;
  return createResourceDefinition("topic", name, serializableConfig, topicSchema);
}
