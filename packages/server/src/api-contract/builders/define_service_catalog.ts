import type { ContractDef } from "../types/contract_def.js";
import type { ServiceCatalogDef } from "../types/service_catalog_def.js";

export function defineServiceCatalog<
  const TOperations extends Readonly<Record<string, ContractDef>>,
>(
  name: string,
  config: {
    readonly version: string;
    readonly operations: TOperations;
    readonly allowDuplicateRoutes?: boolean;
  },
): ServiceCatalogDef<TOperations> {
  if (typeof name !== "string" || name.trim().length === 0) {
    throw new RangeError('Service catalog "name" must be a non-empty string.');
  }
  if (typeof config.version !== "string" || config.version.trim().length === 0) {
    throw new RangeError('Service catalog "version" must be a non-empty string.');
  }

  if (config.allowDuplicateRoutes !== true) {
    const seenRoutes = new Map<string, string>();
    for (const [opName, contract] of Object.entries(config.operations)) {
      const routeKey = `${contract.protocol}:${contract.method ?? "CALL"}:${contract.path}`;
      const existingOp = seenRoutes.get(routeKey);
      if (existingOp !== undefined) {
        throw new Error(
          `Duplicate route "${contract.protocol} ${contract.method ?? "CALL"} ${contract.path}" in service catalog "${name}" (operations "${existingOp}" and "${opName}").`,
        );
      }
      seenRoutes.set(routeKey, opName);
    }
  }

  return Object.freeze({
    name,
    version: config.version,
    operations: Object.freeze(config.operations),
  });
}
