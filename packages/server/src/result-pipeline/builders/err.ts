import type { Err } from "../types/err.js";

export function err<const TError>(error: TError): Err<TError> {
  return Object.freeze({ ok: false, error });
}
