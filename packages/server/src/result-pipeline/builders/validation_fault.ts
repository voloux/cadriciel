import { createPlatformFault } from "./create_platform_fault.js";

import type { FieldValidationIssue } from "../types/field_validation_issue.js";
import type { PlatformFault } from "../types/platform_fault.js";

export function validationFault(
  fieldErrors: readonly FieldValidationIssue[],
  message = "Request validation failed.",
  correlationId?: string,
  details?: Readonly<Record<string, unknown>>,
): PlatformFault<"VALIDATION_FAILED"> {
  return createPlatformFault({
    code: "VALIDATION_FAILED",
    faultClass: "ValidationFault",
    message,
    retryable: false,
    fieldErrors,
    correlationId,
    details,
  });
}
