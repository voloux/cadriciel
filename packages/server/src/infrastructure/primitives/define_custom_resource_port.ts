import { createResourceDefinition } from "./create_resource_definition.js";

import type { ResourceDefinition } from "../types/resource_definition.js";

export function defineCustomResourcePort<TConfig extends Readonly<Record<string, unknown>>>(
  name: string,
  config: TConfig,
): ResourceDefinition<"custom", TConfig> {
  return createResourceDefinition("custom", name, config);
}
