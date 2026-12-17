import type { FaultClass } from "../types/fault_class.js";
import type { PlatformFault } from "../types/platform_fault.js";

export function isPlatformFault(value: unknown): value is PlatformFault {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  if (
    !("code" in value) ||
    !("message" in value) ||
    !("retryable" in value) ||
    !("faultClass" in value)
  ) {
    return false;
  }
  const faultClasses: readonly FaultClass[] = [
    "ValidationFault",
    "AuthorizationFault",
    "DomainConflict",
    "TransientInfrastructureFault",
    "InternalFault",
  ];
  return (
    typeof value.code === "string" &&
    typeof value.message === "string" &&
    typeof value.retryable === "boolean" &&
    typeof value.faultClass === "string" &&
    faultClasses.some((item) => item === value.faultClass)
  );
}
