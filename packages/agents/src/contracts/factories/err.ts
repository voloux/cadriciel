import type { Err } from "../types/err.js";

export function err<TError>(error: TError): Err<TError> {
  return { ok: false, error };
}
