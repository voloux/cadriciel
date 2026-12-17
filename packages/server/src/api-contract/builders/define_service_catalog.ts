import type { ContractDef } from "../types/contract_def.js";
import type { ServiceCatalogDef } from "../types/service_catalog_def.js";

export function defineServiceCatalog<
  const TOperations extends Readonly<Record<string, ContractDef>>,
>(
  name: string,
  config: { readonly version: string; readonly operations: TOperations },
): ServiceCatalogDef<TOperations> {
  return Object.freeze({
    name,
    version: config.version,
    operations: Object.freeze(config.operations),
  });
}
