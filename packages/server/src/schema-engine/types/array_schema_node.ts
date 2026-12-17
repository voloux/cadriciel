import type { SchemaNode } from "./schema_node.js";

export interface ArraySchemaNode<TElement> extends SchemaNode<readonly TElement[]> {
  readonly min: (length: number) => ArraySchemaNode<TElement>;
  readonly max: (length: number) => ArraySchemaNode<TElement>;
  readonly pii: () => ArraySchemaNode<TElement>;
  readonly secret: () => ArraySchemaNode<TElement>;
  readonly encrypted: () => ArraySchemaNode<TElement>;
  readonly blindIndexed: () => ArraySchemaNode<TElement>;
  readonly immutable: () => ArraySchemaNode<TElement>;
  readonly describe: (description: string) => ArraySchemaNode<TElement>;
  readonly deprecated: (sunsetDate: string) => ArraySchemaNode<TElement>;
  readonly refine: (
    predicate: (value: readonly TElement[]) => boolean,
    message?: string,
    code?: string,
  ) => ArraySchemaNode<TElement>;
}
