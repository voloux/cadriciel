import type { AgentErrorCode } from "../types/agent_error_code.js";
import type { AgentPlatformError } from "../types/agent_platform_error.js";

export function createAgentError(
  code: AgentErrorCode,
  message: string,
  options?: { readonly retryable?: boolean; readonly details?: Readonly<Record<string, unknown>> },
): AgentPlatformError {
  return {
    code,
    message,
    retryable: options?.retryable ?? (code === "RETRYABLE_TRANSIENT" || code === "RATE_LIMITED"),
    ...(options?.details !== undefined ? { details: options.details } : {}),
  };
}
