import type { SchemaParseResult } from "./schema_parse_result.js";

export type CompiledValidator<TOutput> = (
  value: unknown,
  path?: string,
) => SchemaParseResult<TOutput>;
