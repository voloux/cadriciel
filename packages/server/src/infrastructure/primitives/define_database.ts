import { createResourceDefinition } from "./create_resource_definition.js";

import type { CapabilityName } from "../../ports/index.js";
import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineDatabase(
  name: string,
  config: {
    readonly engineClass: "relational" | "document";
    readonly requiredCapabilities?: readonly CapabilityName[];
    readonly replicas?: number;
    readonly backupRetentionDays?: number;
  },
): ResourceDefinition<"database", typeof config> {
  if (
    config.replicas !== undefined &&
    (!Number.isFinite(config.replicas) || !Number.isInteger(config.replicas) || config.replicas < 0)
  ) {
    throw new RangeError(
      `Database "${name}" replicas must be a finite integer greater than or equal to 0.`,
    );
  }
  if (
    config.backupRetentionDays !== undefined &&
    (!Number.isFinite(config.backupRetentionDays) || config.backupRetentionDays < 0)
  ) {
    throw new RangeError(
      `Database "${name}" backupRetentionDays must be a finite number greater than or equal to 0.`,
    );
  }
  return createResourceDefinition("database", name, config);
}
