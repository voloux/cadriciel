import type { Ok } from "../types/ok.js";

export function ok<TValue>(value: TValue): Ok<TValue> {
  return { ok: true, value };
}
