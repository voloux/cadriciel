import type { CompiledValidator } from "./compiled_validator.js";
import type { SchemaKind } from "./schema_kind.js";
import type { SchemaMetadata } from "./schema_metadata.js";
import type { SchemaParseResult } from "./schema_parse_result.js";

export interface AnySchemaNode<TOutput = unknown> {
  readonly kind: SchemaKind;
  readonly metadata: SchemaMetadata;
  readonly parse: (value: unknown, path?: string) => SchemaParseResult<TOutput>;
  readonly compile: () => CompiledValidator<TOutput>;
  readonly _phantomOutput?: () => TOutput;
}
