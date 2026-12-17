import { createResourceDefinition } from "./create_resource_definition.js";

import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineCron(
  name: string,
  config: {
    readonly schedule: string;
    readonly timezone: string;
    readonly overlapPolicy: "forbid" | "allow" | "replace";
    readonly timeoutSeconds: number;
  },
): ResourceDefinition<"cron", typeof config> {
  return createResourceDefinition("cron", name, config);
}
