import type { PlatformFault } from "../types/platform_fault.js";

export function isPlatformFault(value: unknown): value is PlatformFault {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  if (
    !("code" in value) ||
    !("faultClass" in value) ||
    !("message" in value) ||
    !("retryable" in value) ||
    !Object.hasOwn(value, "code") ||
    !Object.hasOwn(value, "faultClass") ||
    !Object.hasOwn(value, "message") ||
    !Object.hasOwn(value, "retryable")
  ) {
    return false;
  }
  if (
    typeof value.code !== "string" ||
    value.code.trim().length === 0 ||
    typeof value.message !== "string" ||
    typeof value.retryable !== "boolean" ||
    typeof value.faultClass !== "string"
  ) {
    return false;
  }
  switch (value.faultClass) {
    case "ValidationFault":
    case "AuthorizationFault":
    case "DomainConflict":
    case "TransientInfrastructureFault":
    case "InternalFault": {
      break;
    }
    default: {
      return false;
    }
  }

  if ("retryAfterMs" in value && value.retryAfterMs !== undefined) {
    if (
      !Object.hasOwn(value, "retryAfterMs") ||
      typeof value.retryAfterMs !== "number" ||
      !Number.isFinite(value.retryAfterMs) ||
      value.retryAfterMs < 0
    ) {
      return false;
    }
  }

  if ("correlationId" in value && value.correlationId !== undefined) {
    if (!Object.hasOwn(value, "correlationId") || typeof value.correlationId !== "string") {
      return false;
    }
  }

  if ("fieldErrors" in value && value.fieldErrors !== undefined) {
    if (!Object.hasOwn(value, "fieldErrors") || !Array.isArray(value.fieldErrors)) {
      return false;
    }
    for (const rawIssue of value.fieldErrors) {
      const issue: unknown = rawIssue;
      if (
        typeof issue !== "object" ||
        issue === null ||
        Array.isArray(issue) ||
        !("path" in issue) ||
        !("code" in issue) ||
        !("message" in issue) ||
        !Object.hasOwn(issue, "path") ||
        !Object.hasOwn(issue, "code") ||
        !Object.hasOwn(issue, "message") ||
        typeof issue.path !== "string" ||
        typeof issue.code !== "string" ||
        typeof issue.message !== "string"
      ) {
        return false;
      }
    }
  }

  if ("details" in value && value.details !== undefined) {
    if (
      !Object.hasOwn(value, "details") ||
      typeof value.details !== "object" ||
      value.details === null ||
      Array.isArray(value.details)
    ) {
      return false;
    }
    const detailsProto: unknown = Object.getPrototypeOf(value.details);
    if (detailsProto !== Object.prototype && detailsProto !== null) {
      return false;
    }
  }

  return true;
}
