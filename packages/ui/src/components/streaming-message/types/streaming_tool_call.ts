export interface StreamingToolCall {
  readonly id: string;
  readonly name: string;
  readonly status: "running" | "complete" | "error";
  readonly summary?: string | undefined;
}
