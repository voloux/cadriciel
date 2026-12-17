import { createPlatformFault } from "./create_platform_fault.js";

import type { PlatformFault } from "../types/platform_fault.js";

export function authorizationFault<const TCode extends string>(
  code: TCode,
  message?: string,
  correlationId?: string,
  details?: Readonly<Record<string, unknown>>,
): PlatformFault<TCode>;
export function authorizationFault(
  code?: "UNAUTHORIZED",
  message?: string,
  correlationId?: string,
  details?: Readonly<Record<string, unknown>>,
): PlatformFault<"UNAUTHORIZED">;
export function authorizationFault(
  code = "UNAUTHORIZED",
  message = "Authorization required.",
  correlationId?: string,
  details?: Readonly<Record<string, unknown>>,
): PlatformFault {
  return createPlatformFault({
    code,
    faultClass: "AuthorizationFault",
    message,
    retryable: false,
    correlationId,
    details,
  });
}
