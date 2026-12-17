import type { ContractDef } from "./contract_def.js";

export interface ServiceCatalogDef<
  TOperations extends Readonly<Record<string, ContractDef>> = Readonly<Record<string, ContractDef>>,
> {
  readonly name: string;
  readonly version: string;
  readonly operations: TOperations;
}
