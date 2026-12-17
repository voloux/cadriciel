import type { ModuleDescriptor } from "../../di/index.js";
import type { AnySchemaNode } from "../../schema-engine/index.js";

export interface AnySettingsDefinition<TOutput = unknown> extends ModuleDescriptor<TOutput> {
  readonly namespace: string;
  readonly schema: AnySchemaNode<TOutput>;
}
