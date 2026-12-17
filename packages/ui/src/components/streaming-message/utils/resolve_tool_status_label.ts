import type { StreamingToolCall } from "../types/streaming_tool_call.js";

export function resolveToolStatusLabel(status: StreamingToolCall["status"]): string {
  switch (status) {
    case "running": {
      return "Running";
    }
    case "complete": {
      return "Done";
    }
    case "error": {
      return "Error";
    }
  }
}
