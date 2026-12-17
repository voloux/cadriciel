import type { SchemaNode } from "./schema_node.js";

export interface NumberSchemaNode extends SchemaNode<number> {
  readonly min: (value: number) => NumberSchemaNode;
  readonly max: (value: number) => NumberSchemaNode;
  readonly int: () => NumberSchemaNode;
  readonly pii: () => NumberSchemaNode;
  readonly secret: () => NumberSchemaNode;
  readonly encrypted: () => NumberSchemaNode;
  readonly blindIndexed: () => NumberSchemaNode;
  readonly immutable: () => NumberSchemaNode;
  readonly deprecated: (sunsetDate: string) => NumberSchemaNode;
  readonly describe: (description: string) => NumberSchemaNode;
  readonly refine: (
    predicate: (value: number) => boolean,
    message?: string,
    code?: string,
  ) => NumberSchemaNode;
}
