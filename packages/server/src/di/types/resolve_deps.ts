import type { ModuleDescriptor } from "./module_descriptor.js";

export type ResolveDeps<TMap extends Readonly<Record<string, ModuleDescriptor>>> = {
  readonly [K in keyof TMap]: TMap[K] extends { readonly _phantomInstance?: () => infer TInstance }
    ? TInstance
    : never;
};
