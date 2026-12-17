import type { SchemaNode } from "./schema_node.js";

export interface ArraySchemaNode<TElement> extends SchemaNode<readonly TElement[]> {
  readonly min: (length: number) => ArraySchemaNode<TElement>;
  readonly max: (length: number) => ArraySchemaNode<TElement>;
  readonly describe: (description: string) => ArraySchemaNode<TElement>;
  readonly deprecated: (sunsetDate: string) => ArraySchemaNode<TElement>;
}
