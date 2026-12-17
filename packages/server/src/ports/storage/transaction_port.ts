import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { IsolationLevel } from "../types/isolation_level.js";
import type { TransactionHandle } from "../types/transaction_handle.js";

export interface TransactionPort {
  readonly ping?: (signal?: AbortSignal) => Promise<Result<void, PlatformFault>>;
  readonly begin: (
    isolation: IsolationLevel,
    options?: { readonly signal?: AbortSignal | undefined },
  ) => Promise<Result<TransactionHandle, PlatformFault>>;
  readonly commit: (handle: TransactionHandle) => Promise<Result<void, PlatformFault>>;
  readonly rollback: (handle: TransactionHandle) => Promise<Result<void, PlatformFault>>;
  readonly savepoint: (
    handle: TransactionHandle,
    name: string,
  ) => Promise<Result<void, PlatformFault>>;
  readonly releaseSavepoint: (
    handle: TransactionHandle,
    name: string,
  ) => Promise<Result<void, PlatformFault>>;
  readonly rollbackToSavepoint: (
    handle: TransactionHandle,
    name: string,
  ) => Promise<Result<void, PlatformFault>>;
  readonly dispose?: () => Promise<void> | void;
}
