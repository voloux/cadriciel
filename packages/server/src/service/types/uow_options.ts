import type { IsolationLevel, TransactionHandle } from "../../ports/index.js";

export interface UowOptions {
  readonly isolation?: IsolationLevel;
  readonly propagation?: "required" | "requiresNew";
  readonly isolationMismatchPolicy?: "ignore" | "reject" | "requiresNew";
  readonly onBeforeCommit?: (handle: TransactionHandle) => Promise<void> | void;
  readonly onAfterCommit?: (handle: TransactionHandle) => Promise<void> | void;
  readonly onRollback?: (handle: TransactionHandle) => Promise<void> | void;
  readonly onPostCommitHookError?: (error: unknown) => void;
}
