export type AgUiEvent =
  | {
      readonly type: "RUN_STARTED";
      readonly runId: string;
      readonly agentName: string;
      readonly timestampMs: number;
    }
  | {
      readonly type: "AI_DISCLOSURE";
      readonly runId: string;
      readonly notice: string;
      readonly timestampMs: number;
    }
  | {
      readonly type: "STATE_DELTA";
      readonly runId: string;
      readonly operations: ReadonlyArray<{
        readonly op: "add" | "replace" | "remove";
        readonly path: string;
        readonly value?: unknown;
      }>;
      readonly timestampMs: number;
    }
  | {
      readonly type: "TEXT_MESSAGE_CONTENT";
      readonly runId: string;
      readonly delta: string;
      readonly timestampMs: number;
    }
  | {
      readonly type: "TOOL_CALL_START";
      readonly runId: string;
      readonly callId: string;
      readonly toolId: string;
      readonly timestampMs: number;
    }
  | {
      readonly type: "TOOL_CALL_END";
      readonly runId: string;
      readonly callId: string;
      readonly toolId: string;
      readonly ok: boolean;
      readonly timestampMs: number;
    }
  | {
      readonly type: "GENERATIVE_UI_SPEC";
      readonly runId: string;
      readonly format: "a2ui" | "open-json-ui" | "mcp-apps" | "markdown-fallback";
      readonly spec: unknown;
      readonly timestampMs: number;
    }
  | {
      readonly type: "APPROVAL_REQUIRED";
      readonly runId: string;
      readonly ticketId: string;
      readonly toolId: string;
      readonly rawArguments: Readonly<Record<string, unknown>>;
      readonly impactSummary: string;
      readonly timestampMs: number;
    }
  | {
      readonly type: "RUN_FINISHED";
      readonly runId: string;
      readonly status: string;
      readonly timestampMs: number;
    }
  | {
      readonly type: "RUN_ERROR";
      readonly runId: string;
      readonly code: string;
      readonly message: string;
      readonly timestampMs: number;
    };
