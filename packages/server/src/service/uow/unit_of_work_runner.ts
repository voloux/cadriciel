import { err } from "../../result-pipeline/index.js";

import type { AmbientContextStore } from "../../execution-context/index.js";
import type { RelationalStorePort, TransactionPort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { UowOptions } from "../types/uow_options.js";

export class UnitOfWorkRunner {
  readonly #transactionPort: TransactionPort;
  readonly #database: RelationalStorePort;
  readonly #ambientContext: AmbientContextStore;
  #savepointCounter = 0;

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
    const isolation = options.isolation ?? "readCommitted";
    const propagation = options.propagation ?? "required";
    const activeTx = this.#ambientContext.getCurrent()?.activeTransaction ?? null;

    if (activeTx !== null && propagation === "required") {
      this.#savepointCounter += 1;
      const spName = `sp_${this.#savepointCounter}`;
      const spRes = await this.#transactionPort.savepoint(activeTx, spName);
      if (!spRes.ok) {
        return err(spRes.error);
      }
      try {
        const result = await fn();
        if (!result.ok) {
          await this.#transactionPort.rollbackToSavepoint(activeTx, spName);
          return result;
        }
        const releaseRes = await this.#transactionPort.releaseSavepoint(activeTx, spName);
        if (!releaseRes.ok) {
          return err(releaseRes.error);
        }
        return result;
      } catch (error) {
        await this.#transactionPort.rollbackToSavepoint(activeTx, spName);
        throw error;
      }
    }

    const begun = await this.#transactionPort.begin(isolation);
    if (!begun.ok) {
      return err(begun.error);
    }
    const handle = begun.value;

    try {
      const result = await this.#ambientContext.withTransaction(handle, fn);
      if (!result.ok) {
        await this.#transactionPort.rollback(handle);
        return result;
      }
      const stagedOutbox = handle.getStagedOutboxMessages();
      if (stagedOutbox.length > 0) {
        const appended = await this.#ambientContext.withTransaction(handle, async () =>
          this.#database.appendOutboxMessages(stagedOutbox),
        );
        if (!appended.ok) {
          await this.#transactionPort.rollback(handle);
          return err(appended.error);
        }
      }
      const committed = await this.#transactionPort.commit(handle);
      if (!committed.ok) {
        return err(committed.error);
      }
      return result;
    } catch (error) {
      await this.#transactionPort.rollback(handle);
      throw error;
    }
  }
}
