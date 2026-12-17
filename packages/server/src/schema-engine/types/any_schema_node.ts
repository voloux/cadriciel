import type { CompiledValidator } from "./compiled_validator.js";
import type { SchemaKind } from "./schema_kind.js";
import type { SchemaMetadata } from "./schema_metadata.js";
import type { SchemaParseOptions } from "./schema_parse_options.js";
import type { SchemaParseResult } from "./schema_parse_result.js";

export interface AnySchemaNode<TOutput = unknown> {
  readonly kind: SchemaKind;
  readonly metadata: SchemaMetadata;
  readonly parse: (
    value: unknown,
    path?: string,
    options?: SchemaParseOptions,
  ) => SchemaParseResult<TOutput>;
  readonly compile: (options?: SchemaParseOptions) => CompiledValidator<TOutput>;
  readonly _phantomOutput?: () => TOutput;
}
