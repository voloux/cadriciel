export interface CapabilityVerificationReport {
  readonly satisfied: boolean;
  readonly diagnostics: readonly string[];
}
