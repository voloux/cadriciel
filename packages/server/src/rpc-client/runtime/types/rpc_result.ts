import type { Result } from "../../../result-pipeline/index.js";
import type { RpcError } from "./rpc_error.js";

export type RpcResult<TOutput, TErrorCode extends string = string> = Result<
  TOutput,
  RpcError<TErrorCode>
>;
