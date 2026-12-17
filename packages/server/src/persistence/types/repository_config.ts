import type { CapabilityName } from "../../ports/index.js";
import type { AnySchemaNode } from "../../schema-engine/index.js";
import type { RepositoryCachePolicy } from "./repository_cache_policy.js";
import type { TypedStore } from "./typed_store.js";

export interface RepositoryConfig<TRecord extends object, TMethods> {
  readonly name?: string;
  readonly collection: string;
  readonly schema?: AnySchemaNode;
  readonly tenantScoped?: boolean;
  readonly encryptedFields?: ReadonlyArray<keyof TRecord & string>;
  readonly blindIndexedFields?: ReadonlyArray<keyof TRecord & string>;
  readonly cache?: RepositoryCachePolicy;
  readonly requiredCapabilities?: readonly CapabilityName[];
  readonly maxPageSize?: number;
  readonly schemaVersion?: number;
  readonly methods: (ctx: { readonly store: TypedStore<TRecord> }) => TMethods;
}
