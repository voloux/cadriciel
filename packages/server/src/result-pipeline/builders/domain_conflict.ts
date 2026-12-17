import { createPlatformFault } from "./create_platform_fault.js";

import type { PlatformFault } from "../types/platform_fault.js";

export function domainConflict<const TCode extends string>(
  code: TCode,
  message?: string,
  options?: {
    readonly retryable?: boolean | undefined;
    readonly retryAfterMs?: number | undefined;
    readonly correlationId?: string | undefined;
    readonly details?: Readonly<Record<string, unknown>> | undefined;
  },
): PlatformFault<TCode> {
  return createPlatformFault({
    code,
    faultClass: "DomainConflict",
    message: message ?? `Domain conflict: ${code}.`,
    retryable: options?.retryable ?? false,
    retryAfterMs: options?.retryAfterMs,
    correlationId: options?.correlationId,
    details: options?.details,
  });
}
