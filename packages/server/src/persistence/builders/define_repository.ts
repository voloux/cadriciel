import { createToken } from "../../di/index.js";
import { RepositoryTypedStore } from "../runtime/repository_typed_store.js";

import type { RepositoryConfig } from "../types/repository_config.js";
import type { RepositoryDescriptor } from "../types/repository_descriptor.js";
import type { RepositoryRuntimeDeps } from "../types/repository_runtime_deps.js";

export function defineRepository<TRecord extends object, TMethods>(
  config: RepositoryConfig<TRecord, TMethods>,
): RepositoryDescriptor<TMethods> {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(config.collection)) {
    throw new RangeError(
      `Invalid repository collection name "${config.collection}". Collection names must be non-empty SQL-safe identifiers matching /^[a-zA-Z_][a-zA-Z0-9_]*$/.`,
    );
  }
  const name = config.name ?? `${config.collection}Repository`;
  const token = createToken<TMethods>(`repository.${name}`);
  return Object.freeze({
    name,
    token,
    lifecycle: "singleton",
    collection: config.collection,
    tenantScoped: config.tenantScoped ?? true,
    requiredCapabilities: Object.freeze([...(config.requiredCapabilities ?? [])]),
    createInstance: (deps: RepositoryRuntimeDeps): TMethods => {
      const store = new RepositoryTypedStore<TRecord>(config, deps);
      return config.methods({ store });
    },
  });
}
