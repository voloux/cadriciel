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
  if (config.schedule.trim().length === 0) {
    throw new TypeError(`Cron "${name}" schedule must be a non-empty string.`);
  }
  if (config.timezone.trim().length === 0) {
    throw new TypeError(`Cron "${name}" timezone must be a non-empty string.`);
  }
  if (!Number.isFinite(config.timeoutSeconds) || config.timeoutSeconds <= 0) {
    throw new RangeError(`Cron "${name}" timeoutSeconds must be a finite number greater than 0.`);
  }
  return createResourceDefinition("cron", name, config);
}
