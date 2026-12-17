import { domainConflict, err, transientFault } from "../../result-pipeline/index.js";

import type { AmbientContextStore } from "../../execution-context/index.js";
import type {
  AuditEntryRecord,
  OutboxMessageRecord,
  RelationalStorePort,
  TransactionHandle,
  TransactionPort,
} from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { UowOptions } from "../types/uow_options.js";

export class UnitOfWorkRunner {
  static #nextSavepointId = 0;
  static readonly #managedStates = new WeakMap<
    TransactionHandle,
    {
      readonly rawHandle: TransactionHandle;
      readonly stagedOutbox: OutboxMessageRecord[];
      readonly stagedAudit: AuditEntryRecord[];
      readonly commitHooks: Array<() => Promise<void> | void>;
      readonly rollbackHooks: Array<() => Promise<void> | void>;
    }
  >();

  readonly #transactionPort: TransactionPort;
  readonly #database: RelationalStorePort;
  readonly #ambientContext: AmbientContextStore;

  constructor(options: {
    readonly transactionPort: TransactionPort;
    readonly database: RelationalStorePort;
    readonly ambientContext: AmbientContextStore;
  }) {
    this.#transactionPort = options.transactionPort;
    this.#database = options.database;
    this.#ambientContext = options.ambientContext;
  }

  async run<TValue, TError>(
    fn: () => Promise<Result<TValue, TError>>,
    options: UowOptions = {},
  ): Promise<Result<TValue, TError | PlatformFault>> {
    const frame = this.#ambientContext.getCurrent();
    if (frame?.deadlineSignal.aborted === true) {
      return err(
        transientFault(
          "DEADLINE_EXCEEDED",
          "Ambient request deadline exceeded before starting unit of work.",
          undefined,
          frame.correlationId,
        ),
      );
    }

    const propagation = options.propagation ?? "required";
    const activeTx = frame?.activeTransaction ?? null;

    if (activeTx !== null && propagation === "required") {
      const mismatchPolicy = options.isolationMismatchPolicy ?? "ignore";
      const hasIsolationMismatch =
        options.isolation !== undefined && options.isolation !== activeTx.isolation;
      if (hasIsolationMismatch && mismatchPolicy === "reject") {
        return err(
          domainConflict(
            "ISOLATION_LEVEL_MISMATCH",
            `Requested isolation "${options.isolation}" does not match active transaction isolation "${activeTx.isolation}".`,
            frame === undefined ? undefined : { correlationId: frame.correlationId },
          ),
        );
      }
      if (!hasIsolationMismatch || mismatchPolicy !== "requiresNew") {
        return this.#runNestedSavepoint(activeTx, fn, options);
      }
    }

    const isolation = options.isolation ?? "readCommitted";
    const begun =
      frame?.deadlineSignal === undefined
        ? await this.#transactionPort.begin(isolation)
        : await this.#transactionPort.begin(isolation, { signal: frame.deadlineSignal });
    if (!begun.ok) {
      return err(begun.error);
    }

    const rawHandle = begun.value;
    const managedState: {
      readonly rawHandle: TransactionHandle;
      readonly stagedOutbox: OutboxMessageRecord[];
      readonly stagedAudit: AuditEntryRecord[];
      readonly commitHooks: Array<() => Promise<void> | void>;
      readonly rollbackHooks: Array<() => Promise<void> | void>;
    } = { rawHandle, stagedOutbox: [], stagedAudit: [], commitHooks: [], rollbackHooks: [] };
    const managedHandle = UnitOfWorkRunner.#createManagedHandle(rawHandle, managedState);
    UnitOfWorkRunner.#managedStates.set(managedHandle, managedState);

    let hasCommitted = false;
    let outcome: Result<TValue, TError>;

    try {
      const result = await this.#ambientContext.withTransaction(managedHandle, fn);
      if (!result.ok) {
        await this.#safeRollbackOuter(rawHandle, managedHandle, managedState, options.onRollback);
        return result;
      }
      if (options.onBeforeCommit !== undefined) {
        const beforeCommit = options.onBeforeCommit;
        await this.#ambientContext.withTransaction(managedHandle, async () => {
          await beforeCommit(managedHandle);
        });
      }
      const stagedOutbox = managedHandle.getStagedOutboxMessages();
      if (stagedOutbox.length > 0) {
        const appended = await this.#ambientContext.withTransaction(managedHandle, async () =>
          this.#database.appendOutboxMessages(stagedOutbox),
        );
        if (!appended.ok) {
          await this.#safeRollbackOuter(rawHandle, managedHandle, managedState, options.onRollback);
          return err(appended.error);
        }
      }
      const committed = await this.#transactionPort.commit(rawHandle);
      if (!committed.ok) {
        return err(committed.error);
      }
      hasCommitted = true;
      outcome = result;
    } catch (error) {
      if (!hasCommitted) {
        await this.#safeRollbackOuter(rawHandle, managedHandle, managedState, options.onRollback);
      }
      throw error;
    }

    await this.#runPostCommitHooks(
      managedState.commitHooks,
      managedHandle,
      options.onAfterCommit,
      options.onPostCommitHookError,
    );

    return outcome;
  }

  async #runNestedSavepoint<TValue, TError>(
    activeTx: TransactionHandle,
    fn: () => Promise<Result<TValue, TError>>,
    options: UowOptions,
  ): Promise<Result<TValue, TError | PlatformFault>> {
    UnitOfWorkRunner.#nextSavepointId += 1;
    const spName = `sp_${UnitOfWorkRunner.#nextSavepointId}`;

    const existingManaged = UnitOfWorkRunner.#managedStates.get(activeTx);
    const targetHandle = existingManaged?.rawHandle ?? activeTx;

    const spRes = await this.#transactionPort.savepoint(targetHandle, spName);
    if (!spRes.ok) {
      return err(spRes.error);
    }

    if (existingManaged !== undefined) {
      const outboxLen = existingManaged.stagedOutbox.length;
      const auditLen = existingManaged.stagedAudit.length;
      const commitHooksLen = existingManaged.commitHooks.length;
      const rollbackHooksLen = existingManaged.rollbackHooks.length;
      const restoreSnapshot = (): void => {
        existingManaged.stagedOutbox.splice(outboxLen);
        existingManaged.stagedAudit.splice(auditLen);
        existingManaged.commitHooks.splice(commitHooksLen);
        existingManaged.rollbackHooks.splice(rollbackHooksLen);
      };

      try {
        const result = await fn();
        if (!result.ok) {
          await this.#safeRollbackToSavepoint(targetHandle, spName);
          restoreSnapshot();
          await this.#safeRunCallback(options.onRollback, activeTx);
          return result;
        }
        if (options.onBeforeCommit !== undefined) {
          await options.onBeforeCommit(activeTx);
        }
        const releaseRes = await this.#transactionPort.releaseSavepoint(targetHandle, spName);
        if (!releaseRes.ok) {
          await this.#safeRollbackToSavepoint(targetHandle, spName);
          restoreSnapshot();
          await this.#safeRunCallback(options.onRollback, activeTx);
          return err(releaseRes.error);
        }
        this.#attachNestedLifecycleHooks(activeTx, options);
        return result;
      } catch (error) {
        await this.#safeRollbackToSavepoint(targetHandle, spName);
        restoreSnapshot();
        await this.#safeRunCallback(options.onRollback, activeTx);
        throw error;
      }
    }

    const bufferedState: {
      readonly rawHandle: TransactionHandle;
      readonly stagedOutbox: OutboxMessageRecord[];
      readonly stagedAudit: AuditEntryRecord[];
      readonly commitHooks: Array<() => Promise<void> | void>;
      readonly rollbackHooks: Array<() => Promise<void> | void>;
    } = {
      rawHandle: activeTx,
      stagedOutbox: [],
      stagedAudit: [],
      commitHooks: [],
      rollbackHooks: [],
    };
    const bufferedHandle = UnitOfWorkRunner.#createManagedHandle(activeTx, bufferedState);
    UnitOfWorkRunner.#managedStates.set(bufferedHandle, bufferedState);

    try {
      const result = await this.#ambientContext.withTransaction(bufferedHandle, fn);
      if (!result.ok) {
        await this.#safeRollbackToSavepoint(targetHandle, spName);
        await this.#safeRunCallback(options.onRollback, bufferedHandle);
        return result;
      }
      if (options.onBeforeCommit !== undefined) {
        const beforeCommit = options.onBeforeCommit;
        await this.#ambientContext.withTransaction(bufferedHandle, async () => {
          await beforeCommit(bufferedHandle);
        });
      }
      const releaseRes = await this.#transactionPort.releaseSavepoint(targetHandle, spName);
      if (!releaseRes.ok) {
        await this.#safeRollbackToSavepoint(targetHandle, spName);
        await this.#safeRunCallback(options.onRollback, bufferedHandle);
        return err(releaseRes.error);
      }
      for (const record of bufferedState.stagedOutbox) {
        activeTx.stageOutboxMessage(record);
      }
      for (const record of bufferedState.stagedAudit) {
        activeTx.stageAuditRecord(record);
      }
      for (const hook of bufferedState.commitHooks) {
        activeTx.onCommit(hook);
      }
      for (const hook of bufferedState.rollbackHooks) {
        activeTx.onRollback(hook);
      }
      this.#attachNestedLifecycleHooks(activeTx, options);
      return result;
    } catch (error) {
      await this.#safeRollbackToSavepoint(targetHandle, spName);
      await this.#safeRunCallback(options.onRollback, bufferedHandle);
      throw error;
    }
  }

  #attachNestedLifecycleHooks(activeTx: TransactionHandle, options: UowOptions): void {
    if (options.onAfterCommit !== undefined) {
      const afterCommit = options.onAfterCommit;
      const onHookError = options.onPostCommitHookError;
      activeTx.onCommit(async () => {
        try {
          await afterCommit(activeTx);
        } catch (hookError) {
          UnitOfWorkRunner.#safeReportHookError(onHookError, hookError);
        }
      });
    }
    if (options.onRollback !== undefined) {
      const onRollback = options.onRollback;
      activeTx.onRollback(async () => {
        await onRollback(activeTx);
      });
    }
  }

  async #safeRollbackToSavepoint(handle: TransactionHandle, spName: string): Promise<void> {
    try {
      await this.#transactionPort.rollbackToSavepoint(handle, spName);
    } catch {
      // Never mask the original failure with a rollbackToSavepoint error.
    }
  }

  async #safeRollbackOuter(
    rawHandle: TransactionHandle,
    managedHandle: TransactionHandle,
    managedState: { readonly rollbackHooks: ReadonlyArray<() => Promise<void> | void> },
    onRollback: ((handle: TransactionHandle) => Promise<void> | void) | undefined,
  ): Promise<void> {
    try {
      await this.#transactionPort.rollback(rawHandle);
    } catch {
      // Never mask the original failure with a rollback error.
    }
    await managedState.rollbackHooks.reduce<Promise<void>>(async (chain, hook) => {
      await chain;
      try {
        await hook();
      } catch {
        // Isolate rollback hook failures so remaining hooks run and original error is preserved.
      }
    }, Promise.resolve());
    await this.#safeRunCallback(onRollback, managedHandle);
  }

  async #runPostCommitHooks(
    commitHooks: ReadonlyArray<() => Promise<void> | void>,
    handle: TransactionHandle,
    onAfterCommit: ((txHandle: TransactionHandle) => Promise<void> | void) | undefined,
    onPostCommitHookError: ((error: unknown) => void) | undefined,
  ): Promise<void> {
    await commitHooks.reduce<Promise<void>>(async (chain, hook) => {
      await chain;
      try {
        await hook();
      } catch (hookError) {
        UnitOfWorkRunner.#safeReportHookError(onPostCommitHookError, hookError);
      }
    }, Promise.resolve());

    if (onAfterCommit !== undefined) {
      try {
        await onAfterCommit(handle);
      } catch (hookError) {
        UnitOfWorkRunner.#safeReportHookError(onPostCommitHookError, hookError);
      }
    }
  }

  async #safeRunCallback(
    hook: ((handle: TransactionHandle) => Promise<void> | void) | undefined,
    handle: TransactionHandle,
  ): Promise<void> {
    if (hook === undefined) {
      return;
    }
    try {
      await hook(handle);
    } catch {
      // Never mask the primary transaction outcome with a rollback hook error.
    }
  }

  static #safeReportHookError(
    onError: ((error: unknown) => void) | undefined,
    error: unknown,
  ): void {
    if (onError === undefined) {
      return;
    }
    try {
      onError(error);
    } catch {
      // Never allow post-commit error observer to throw after commit has succeeded.
    }
  }

  static #createManagedHandle(
    rawHandle: TransactionHandle,
    state: {
      readonly stagedOutbox: OutboxMessageRecord[];
      readonly stagedAudit: AuditEntryRecord[];
      readonly commitHooks: Array<() => Promise<void> | void>;
      readonly rollbackHooks: Array<() => Promise<void> | void>;
    },
  ): TransactionHandle {
    return {
      id: rawHandle.id,
      isolation: rawHandle.isolation,
      depth: rawHandle.depth,
      onCommit: (hook) => {
        state.commitHooks.push(hook);
      },
      onRollback: (hook) => {
        state.rollbackHooks.push(hook);
      },
      stageOutboxMessage: (record) => {
        state.stagedOutbox.push(record);
      },
      stageAuditRecord: (record) => {
        state.stagedAudit.push(record);
      },
      getStagedOutboxMessages: () => [
        ...rawHandle.getStagedOutboxMessages(),
        ...state.stagedOutbox,
      ],
      getStagedAuditRecords: () => [...rawHandle.getStagedAuditRecords(), ...state.stagedAudit],
    };
  }
}
