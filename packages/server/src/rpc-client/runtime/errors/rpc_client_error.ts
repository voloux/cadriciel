import type { RpcError } from "../types/rpc_error.js";

export class RpcClientError<TCode extends string = string> extends Error {
  readonly rpcError: RpcError<TCode>;

  constructor(rpcError: RpcError<TCode>) {
    super(rpcError.message);
    this.name = "RpcClientError";
    this.rpcError = rpcError;
  }
}
