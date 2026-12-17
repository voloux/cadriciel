import type { FieldValidationIssue } from "../../result-pipeline/index.js";

export interface ProblemDetailsResponse {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string;
  readonly code: string;
  readonly faultClass: string;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;
  readonly correlationId?: string;
  readonly fieldErrors?: readonly FieldValidationIssue[];
}
