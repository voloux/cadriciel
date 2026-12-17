import type { AdapterCapabilities, CapabilityName } from "../../ports/index.js";

export type AssertCapabilities<
  TProvided extends AdapterCapabilities,
  TRequired extends readonly CapabilityName[],
> = {
  readonly [K in TRequired[number]]: TProvided[K] extends true ? true : never;
};
