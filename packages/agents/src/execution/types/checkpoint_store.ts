import type { RunCheckpoint } from "./run_checkpoint.js";

export interface CheckpointStore {
  readonly save: (checkpoint: RunCheckpoint) => Promise<void>;
  readonly loadLatest: (runId: string) => Promise<RunCheckpoint | null>;
  readonly loadHistory: (runId: string) => Promise<readonly RunCheckpoint[]>;
}
