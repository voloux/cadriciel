import type { OpenChangeReason } from "./open_change_reason.js";

export interface OpenChangeDetails {
  readonly reason: OpenChangeReason;
  readonly event?: unknown;
  readonly isCanceled: boolean;
  readonly cancel: () => void;
}
