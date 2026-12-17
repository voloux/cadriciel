import type { InjectionToken } from "../types/injection_token.js";

export function createToken<TValue>(name: string): InjectionToken<TValue> {
  return Object.freeze({ id: Symbol(name), name });
}
