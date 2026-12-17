import type { FaultClass } from "../types/fault_class.js";
import type { FieldValidationIssue } from "../types/field_validation_issue.js";
import type { PlatformFault } from "../types/platform_fault.js";

export function createPlatformFault<const TCode extends string>(input: {
  readonly code: TCode;
  readonly faultClass: FaultClass;
  readonly message: string;
  readonly retryable: boolean;
  readonly retryAfterMs?: number | undefined;
  readonly correlationId?: string | undefined;
  readonly fieldErrors?: readonly FieldValidationIssue[] | undefined;
  readonly details?: Readonly<Record<string, unknown>> | undefined;
}): PlatformFault<TCode> {
  let validRetryAfterMs: number | undefined;
  if (
    input.retryAfterMs !== undefined &&
    Number.isFinite(input.retryAfterMs) &&
    input.retryAfterMs >= 0
  ) {
    validRetryAfterMs = input.retryAfterMs === 0 ? 0 : input.retryAfterMs;
  }
  const frozenFieldErrors =
    input.fieldErrors === undefined
      ? undefined
      : Object.freeze(
          input.fieldErrors.map((issue) =>
            Object.freeze({ path: issue.path, code: issue.code, message: issue.message }),
          ),
        );
  const frozenDetails =
    input.details === undefined ? undefined : Object.freeze({ ...input.details });

  return Object.freeze({
    code: input.code,
    faultClass: input.faultClass,
    message: input.message,
    retryable: input.retryable,
    ...(validRetryAfterMs === undefined ? {} : { retryAfterMs: validRetryAfterMs }),
    ...(input.correlationId === undefined ? {} : { correlationId: input.correlationId }),
    ...(frozenFieldErrors === undefined ? {} : { fieldErrors: frozenFieldErrors }),
    ...(frozenDetails === undefined ? {} : { details: frozenDetails }),
  });
}
