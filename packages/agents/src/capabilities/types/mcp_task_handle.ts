export interface McpTaskHandle {
  readonly taskId: string;
  readonly serverName: string;
  readonly toolName: string;
  readonly status: "submitted" | "running" | "input_required" | "completed" | "canceled" | "failed";
  readonly lastHeartbeatMs: number;
  readonly heartbeatTimeoutMs: number;
  readonly inputPrompt?: string;
  readonly result?: unknown;
}
