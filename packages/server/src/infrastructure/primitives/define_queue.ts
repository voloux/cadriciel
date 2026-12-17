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
): ResourceDefinition<
  "queue",
  {
    readonly fifo?: boolean;
    readonly visibilityTimeoutSeconds?: number;
    readonly maxAttempts?: number;
    readonly deadLetterQueue?: boolean;
  }
> {
  if (
    config.visibilityTimeoutSeconds !== undefined &&
    (!Number.isFinite(config.visibilityTimeoutSeconds) || config.visibilityTimeoutSeconds <= 0)
  ) {
    throw new RangeError(
      `Queue "${name}" visibilityTimeoutSeconds must be a finite number greater than 0.`,
    );
  }
  if (
    config.maxAttempts !== undefined &&
    (!Number.isFinite(config.maxAttempts) ||
      !Number.isInteger(config.maxAttempts) ||
      config.maxAttempts < 1)
  ) {
    throw new RangeError(
      `Queue "${name}" maxAttempts must be a finite integer greater than or equal to 1.`,
    );
  }
  const { payloadSchema, ...serializableConfig } = config;
  return createResourceDefinition("queue", name, serializableConfig, payloadSchema);
}
