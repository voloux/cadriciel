import type { AgentErrorCode } from "./agent_error_code.js";

export interface AgentPlatformError {
  readonly code: AgentErrorCode;
  readonly message: string;
  readonly retryable: boolean;
  readonly details?: Readonly<Record<string, unknown>>;
}
