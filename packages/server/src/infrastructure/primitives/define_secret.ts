import { createResourceDefinition } from "./create_resource_definition.js";

import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineSecret(
  name: string,
  config: { readonly rotationDays?: number; readonly classification: "secret" | "pii" },
): ResourceDefinition<"secret", typeof config> {
  return createResourceDefinition("secret", name, config);
}
