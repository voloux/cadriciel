export interface BrowserActionRecord {
  readonly seq: number;
  readonly traceId: string;
  readonly action: "navigate" | "click" | "type" | "screenshot" | "takeover_start" | "takeover_end";
  readonly target: string;
  readonly domSnapshotHash: string;
  readonly frameHash: string;
  readonly timestampMs: number;
}
