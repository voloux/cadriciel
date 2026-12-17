import type { Err } from "../types/err.js";
import type { Result } from "../types/result.js";

export function isErr<TValue, TError>(result: Result<TValue, TError>): result is Err<TError> {
  return !result.ok;
}
