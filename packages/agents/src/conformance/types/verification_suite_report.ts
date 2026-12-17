import type { VerificationGateResult } from "./verification_gate_result.js";

export interface VerificationSuiteReport {
  readonly passed: boolean;
  readonly totalGates: number;
  readonly passedGates: number;
  readonly totalDurationMs: number;
  readonly gates: readonly VerificationGateResult[];
}
