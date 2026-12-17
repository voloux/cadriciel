import { createPlatformFault } from "./create_platform_fault.js";

import type { PlatformFault } from "../types/platform_fault.js";

export function domainConflict<const TCode extends string>(
  code: TCode,
  message?: string,
  options?: {
    readonly retryable?: boolean;
    readonly retryAfterMs?: number;
    readonly correlationId?: string;
    readonly details?: Readonly<Record<string, unknown>>;
  },
): PlatformFault<TCode> {
  return createPlatformFault({
    code,
    faultClass: "DomainConflict",
    message: message ?? `Domain conflict: ${code}.`,
    retryable: options?.retryable ?? false,
    ...(options?.retryAfterMs === undefined ? {} : { retryAfterMs: options.retryAfterMs }),
    ...(options?.correlationId === undefined ? {} : { correlationId: options.correlationId }),
    ...(options?.details === undefined ? {} : { details: options.details }),
  });
}
