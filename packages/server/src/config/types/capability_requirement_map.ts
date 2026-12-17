import type { CapabilityName } from "../../ports/index.js";

export interface CapabilityRequirementMap {
  readonly database?: readonly CapabilityName[] | undefined;
  readonly cache?: readonly CapabilityName[] | undefined;
  readonly broker?: readonly CapabilityName[] | undefined;
  readonly crypto?: readonly CapabilityName[] | undefined;
  readonly transport?: readonly CapabilityName[] | undefined;
  readonly [category: string]: readonly CapabilityName[] | undefined;
}
