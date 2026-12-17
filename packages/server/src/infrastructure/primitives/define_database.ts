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
  return createResourceDefinition("database", name, config);
}
