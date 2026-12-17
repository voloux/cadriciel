import type { CompiledValidator } from "./compiled_validator.js";
import type { SchemaKind } from "./schema_kind.js";
import type { SchemaMetadata } from "./schema_metadata.js";
import type { SchemaParseOptions } from "./schema_parse_options.js";
import type { SchemaParseResult } from "./schema_parse_result.js";

export interface SchemaNode<TOutput = unknown> {
  readonly kind: SchemaKind;
  readonly metadata: SchemaMetadata;
  readonly parse: (
    value: unknown,
    path?: string,
    options?: SchemaParseOptions,
  ) => SchemaParseResult<TOutput>;
  readonly compile: (options?: SchemaParseOptions) => CompiledValidator<TOutput>;
  readonly optional: () => SchemaNode<TOutput | undefined>;
  readonly nullable: () => SchemaNode<TOutput | null>;
  readonly default: (value: TOutput) => SchemaNode<TOutput>;
  readonly pii: () => SchemaNode<TOutput>;
  readonly secret: () => SchemaNode<TOutput>;
  readonly encrypted: () => SchemaNode<TOutput>;
  readonly blindIndexed: () => SchemaNode<TOutput>;
  readonly immutable: () => SchemaNode<TOutput>;
  readonly deprecated: (sunsetDate: string) => SchemaNode<TOutput>;
  readonly describe: (description: string) => SchemaNode<TOutput>;
  readonly refine: (
    predicate: (value: TOutput) => boolean,
    message?: string,
    code?: string,
  ) => SchemaNode<TOutput>;
  readonly _phantomOutput?: () => TOutput;
}
