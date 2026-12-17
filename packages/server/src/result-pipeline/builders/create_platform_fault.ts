import type { FaultClass } from "../types/fault_class.js";
import type { FieldValidationIssue } from "../types/field_validation_issue.js";
import type { PlatformFault } from "../types/platform_fault.js";

export function createPlatformFault<const TCode extends string>(input: {
  readonly code: TCode;
  readonly faultClass: FaultClass;
  readonly message: string;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;
  readonly correlationId?: string;
  readonly fieldErrors?: readonly FieldValidationIssue[];
  readonly details?: Readonly<Record<string, unknown>>;
}): PlatformFault<TCode> {
  return {
    code: input.code,
    faultClass: input.faultClass,
    message: input.message,
    retryable: input.retryable,
    ...(input.retryAfterMs === undefined ? {} : { retryAfterMs: input.retryAfterMs }),
    ...(input.correlationId === undefined ? {} : { correlationId: input.correlationId }),
    ...(input.fieldErrors === undefined ? {} : { fieldErrors: input.fieldErrors }),
    ...(input.details === undefined ? {} : { details: input.details }),
  };
}
