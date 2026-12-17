import type { InjectionToken } from "../types/injection_token.js";

export function createToken<TValue>(name: string): InjectionToken<TValue> {
  if (name.trim().length === 0) {
    throw new TypeError("Injection token name must be a non-empty string.");
  }
  return Object.freeze({ id: Symbol(name), name });
}
