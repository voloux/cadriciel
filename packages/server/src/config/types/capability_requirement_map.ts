import type { CapabilityName } from "../../ports/index.js";

export interface CapabilityRequirementMap {
  readonly database?: readonly CapabilityName[];
  readonly cache?: readonly CapabilityName[];
  readonly broker?: readonly CapabilityName[];
  readonly crypto?: readonly CapabilityName[];
  readonly transport?: readonly CapabilityName[];
}
