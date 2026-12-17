import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export interface SagaStep<TState> {
  readonly name: string;
  readonly execute: (state: TState, signal?: AbortSignal) => Promise<Result<TState, PlatformFault>>;
  readonly compensate: (
    state: TState,
    signal?: AbortSignal,
  ) => Promise<Result<void, PlatformFault>>;
  readonly timeoutMs?: number;
}
