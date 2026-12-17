import type { ModuleDescriptor } from "../../di/index.js";
import type { InferObjectShape, ObjectSchemaNode, SchemaShape } from "../../schema-engine/index.js";

export interface SettingsDefinition<
  TShape extends SchemaShape = SchemaShape,
> extends ModuleDescriptor<InferObjectShape<TShape>> {
  readonly namespace: string;
  readonly schema: ObjectSchemaNode<TShape>;
}
