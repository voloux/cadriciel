import type { FieldValidationIssue, Result } from "../../result-pipeline/index.js";

export type SchemaParseResult<TOutput> = Result<TOutput, readonly FieldValidationIssue[]>;
