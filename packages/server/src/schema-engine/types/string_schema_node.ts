import type { SchemaNode } from "./schema_node.js";

export interface StringSchemaNode extends SchemaNode<string> {
  readonly min: (length: number) => StringSchemaNode;
  readonly max: (length: number) => StringSchemaNode;
  readonly trim: () => StringSchemaNode;
  readonly email: () => StringSchemaNode;
  readonly uuid: () => StringSchemaNode;
  readonly isoDateTime: () => StringSchemaNode;
  readonly pattern: (regex: RegExp) => StringSchemaNode;
  readonly pii: () => StringSchemaNode;
  readonly secret: () => StringSchemaNode;
  readonly encrypted: () => StringSchemaNode;
  readonly blindIndexed: () => StringSchemaNode;
  readonly immutable: () => StringSchemaNode;
  readonly deprecated: (sunsetDate: string) => StringSchemaNode;
  readonly describe: (description: string) => StringSchemaNode;
  readonly refine: (
    predicate: (value: string) => boolean,
    message?: string,
    code?: string,
  ) => StringSchemaNode;
}
