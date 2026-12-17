import { SchemaNodeEngine } from "../compilers/schema_node_engine.js";

export const schema = {
  string: SchemaNodeEngine.string,
  uuid: SchemaNodeEngine.uuid,
  isoDateTime: SchemaNodeEngine.isoDateTime,
  number: SchemaNodeEngine.number,
  int: SchemaNodeEngine.int,
  boolean: SchemaNodeEngine.boolean,
  literal: SchemaNodeEngine.literal,
  enum: SchemaNodeEngine.enum,
  object: SchemaNodeEngine.object,
  named: SchemaNodeEngine.named,
  array: SchemaNodeEngine.array,
  record: SchemaNodeEngine.record,
  union: SchemaNodeEngine.union,
} as const;
