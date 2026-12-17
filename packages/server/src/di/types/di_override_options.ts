import type { DiLifecycle } from "./di_lifecycle.js";
import type { InjectionToken } from "./injection_token.js";

export interface DiOverrideOptions<TValue = unknown> {
  readonly lifecycle?: DiLifecycle | undefined;
  readonly dependencies?: readonly InjectionToken[] | undefined;
  readonly dispose?: ((instance: TValue) => Promise<void> | void) | undefined;
}
