import { createResourceDefinition } from "./create_resource_definition.js";

import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineSecret(
  name: string,
  config: { readonly rotationDays?: number; readonly classification: "secret" | "pii" },
): ResourceDefinition<"secret", typeof config> {
  if (
    config.rotationDays !== undefined &&
    (!Number.isFinite(config.rotationDays) || config.rotationDays <= 0)
  ) {
    throw new RangeError(`Secret "${name}" rotationDays must be a finite number greater than 0.`);
  }
  return createResourceDefinition("secret", name, config);
}
