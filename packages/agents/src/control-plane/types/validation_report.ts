import type { ValidationIssue } from "./validation_issue.js";

export interface ValidationReport {
  readonly valid: boolean;
  readonly issues: readonly ValidationIssue[];
}
