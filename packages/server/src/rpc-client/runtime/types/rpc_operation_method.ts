import type { ContractDef } from "../../../api-contract/index.js";
import type { Infer } from "../../../schema-engine/index.js";
import type { RpcCallOptions } from "./rpc_call_options.js";
import type { RpcResult } from "./rpc_result.js";

export type RpcOperationMethod<
  TContract extends ContractDef,
  TMode extends "result" | "throw",
> = TContract["protocol"] extends "ws" | "sse"
  ? (
      params: Infer<TContract["input"]>,
      options?: RpcCallOptions,
    ) => AsyncIterable<Infer<TContract["output"]>>
  : TMode extends "throw"
    ? (
        params: Infer<TContract["input"]>,
        options?: RpcCallOptions,
      ) => Promise<Infer<TContract["output"]>>
    : (
        params: Infer<TContract["input"]>,
        options?: RpcCallOptions,
      ) => Promise<RpcResult<Infer<TContract["output"]>, TContract["errors"][number]>>;
