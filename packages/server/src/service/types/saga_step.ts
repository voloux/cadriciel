import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export interface SagaStep<TState> {
  readonly name: string;
  readonly execute: (state: TState) => Promise<Result<TState, PlatformFault>>;
  readonly compensate: (state: TState) => Promise<Result<void, PlatformFault>>;
}
