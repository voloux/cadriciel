import type { Ok } from "../types/ok.js";

export function ok<const TValue>(value: TValue): Ok<TValue> {
  return Object.freeze({ ok: true, value });
}
