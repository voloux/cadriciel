import type { FaultClass } from "./fault_class.js";
import type { FieldValidationIssue } from "./field_validation_issue.js";

export interface PlatformFault<TCode extends string = string> {
  readonly code: TCode;
  readonly faultClass: FaultClass;
  readonly message: string;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;
  readonly correlationId?: string;
  readonly fieldErrors?: readonly FieldValidationIssue[];
  readonly details?: Readonly<Record<string, unknown>>;
}
