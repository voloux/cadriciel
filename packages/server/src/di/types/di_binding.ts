import type { DiLifecycle } from "./di_lifecycle.js";
import type { InjectionToken } from "./injection_token.js";

export interface DiBinding<TValue = unknown> {
  readonly token: InjectionToken<TValue>;
  readonly lifecycle: DiLifecycle;
  readonly dependencies?: readonly InjectionToken[];
  readonly factory: (resolve: <TDep>(token: InjectionToken<TDep>) => TDep) => TValue;
  readonly dispose?: (instance: TValue) => Promise<void> | void;
}
