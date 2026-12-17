import type { Ok } from "../types/ok.js";
import type { Result } from "../types/result.js";

export function isOk<TValue, TError>(result: Result<TValue, TError>): result is Ok<TValue> {
  return result.ok;
}
