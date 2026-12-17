import type { ExecutionContextFrame } from "../../execution-context/index.js";
import type { TransportRequest } from "../../ports/index.js";

export interface ControllerContext<TInput, TDeps> {
  readonly input: TInput;
  readonly deps: TDeps;
  readonly context: ExecutionContextFrame;
  readonly request: TransportRequest;
}
