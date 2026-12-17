import type { ConformanceCaseResult } from "./conformance_case_result.js";

export interface ConformanceSuiteResult {
  readonly suite: string;
  readonly passed: boolean;
  readonly cases: readonly ConformanceCaseResult[];
}
