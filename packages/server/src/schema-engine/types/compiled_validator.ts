import type { SchemaParseOptions } from "./schema_parse_options.js";
import type { SchemaParseResult } from "./schema_parse_result.js";

export type CompiledValidator<TOutput> = (
  value: unknown,
  path?: string,
  options?: SchemaParseOptions,
) => SchemaParseResult<TOutput>;
