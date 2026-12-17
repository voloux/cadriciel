export interface TriggerJob {
  readonly jobId: string;
  readonly triggerType:
    | "ag-ui-session"
    | "queue"
    | "cron"
    | "webhook"
    | "event-bus"
    | "durable-wait";
  readonly source: string;
  readonly tenantId: string;
  readonly agentName: string;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly scheduledAtMs: number;
  readonly wakeAtMs?: number;
  readonly signalName?: string;
  readonly status: "pending" | "sleeping" | "dispatched" | "completed";
}
