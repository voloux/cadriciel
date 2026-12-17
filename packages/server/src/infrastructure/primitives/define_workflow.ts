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
  if (
    config.maxDurationSeconds !== undefined &&
    (!Number.isFinite(config.maxDurationSeconds) || config.maxDurationSeconds <= 0)
  ) {
    throw new RangeError(
      `Workflow "${name}" maxDurationSeconds must be a finite number greater than 0.`,
    );
  }
  if (
    config.compensationTimeoutSeconds !== undefined &&
    (!Number.isFinite(config.compensationTimeoutSeconds) || config.compensationTimeoutSeconds <= 0)
  ) {
    throw new RangeError(
      `Workflow "${name}" compensationTimeoutSeconds must be a finite number greater than 0.`,
    );
  }
  return createResourceDefinition("workflow", name, config);
}
