import { createPlatformFault } from "./create_platform_fault.js";

import type { PlatformFault } from "../types/platform_fault.js";

export function transientFault<const TCode extends string>(
  code: TCode,
  message = "Transient infrastructure failure.",
  retryAfterMs?: number,
  correlationId?: string,
): PlatformFault<TCode> {
  return createPlatformFault({
    code,
    faultClass: "TransientInfrastructureFault",
    message,
    retryable: true,
    ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
    ...(correlationId === undefined ? {} : { correlationId }),
  });
}
