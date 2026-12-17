import type { GuardrailFinding } from "./guardrail_finding.js";

export interface GuardrailScanResult {
  readonly blocked: boolean;
  readonly redacted: boolean;
  readonly sanitizedText: string;
  readonly findings: readonly GuardrailFinding[];
}
