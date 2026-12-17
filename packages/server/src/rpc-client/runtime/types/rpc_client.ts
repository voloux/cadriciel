import type { ServiceCatalogDef } from "../../../api-contract/index.js";
import type { RpcOperationMethod } from "./rpc_operation_method.js";

export type RpcClient<
  TCatalog extends ServiceCatalogDef,
  TMode extends "result" | "throw" = "result",
> = {
  readonly [K in keyof TCatalog["operations"]]: RpcOperationMethod<
    TCatalog["operations"][K],
    TMode
  >;
} & {
  readonly withThrow: () => RpcClient<TCatalog, "throw">;
  readonly withResult: () => RpcClient<TCatalog>;
};
