import type { ParseError } from "./parse_error.js";
import type { ParsedCheckArgs } from "./parsed_check_args.js";

export type ParsedCliResult = ParsedCheckArgs | ParseError;
