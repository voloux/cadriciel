import { createPlatformFault } from "./create_platform_fault.js";

import type { PlatformFault } from "../types/platform_fault.js";

export function internalFault(
  correlationId?: string,
  message = "An unexpected internal error occurred.",
  details?: Readonly<Record<string, unknown>>,
): PlatformFault<"INTERNAL_ERROR"> {
  return createPlatformFault({
    code: "INTERNAL_ERROR",
    faultClass: "InternalFault",
    message,
    retryable: false,
    correlationId,
    details,
  });
}
