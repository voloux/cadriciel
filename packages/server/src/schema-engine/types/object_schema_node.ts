import type { InferObjectShape } from "./infer_object_shape.js";
import type { SchemaNode } from "./schema_node.js";
import type { SchemaShape } from "./schema_shape.js";

export interface ObjectSchemaNode<TShape extends SchemaShape> extends SchemaNode<
  InferObjectShape<TShape>
> {
  readonly shape: TShape;
  readonly passthrough: (auditReason: string) => ObjectSchemaNode<TShape>;
  readonly pii: () => ObjectSchemaNode<TShape>;
  readonly secret: () => ObjectSchemaNode<TShape>;
  readonly encrypted: () => ObjectSchemaNode<TShape>;
  readonly blindIndexed: () => ObjectSchemaNode<TShape>;
  readonly immutable: () => ObjectSchemaNode<TShape>;
  readonly describe: (description: string) => ObjectSchemaNode<TShape>;
  readonly deprecated: (sunsetDate: string) => ObjectSchemaNode<TShape>;
  readonly refine: (
    predicate: (value: InferObjectShape<TShape>) => boolean,
    message?: string,
    code?: string,
  ) => ObjectSchemaNode<TShape>;
}
