import type { CapabilityViolation } from "./capability_violation.js";

export interface CapabilityVerificationReport {
  readonly satisfied: boolean;
  readonly diagnostics: readonly string[];
  readonly warnings: readonly string[];
  readonly violations: readonly CapabilityViolation[];
}
