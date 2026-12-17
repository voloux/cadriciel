import type { ToolErrorCategory } from "./tool_error_category.js";

export interface ToolExecutionError {
  readonly category: ToolErrorCategory;
  readonly message: string;
  readonly retryable: boolean;
  readonly details?: Readonly<Record<string, unknown>>;
}
