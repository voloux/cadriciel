import type { DiLifecycle } from "./di_lifecycle.js";
import type { InjectionToken } from "./injection_token.js";

export interface ModuleDescriptor<TInstance = unknown> {
  readonly name: string;
  readonly token: InjectionToken<TInstance>;
  readonly lifecycle: DiLifecycle;
  readonly _phantomInstance?: () => TInstance;
}
