import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AdapterCapabilities } from "../types/adapter_capabilities.js";
import type { QueryOptions } from "../types/query_options.js";
import type { TransactionHandle } from "../types/transaction_handle.js";

export interface DocumentStorePort {
  readonly name: string;
  readonly capabilities: AdapterCapabilities;
  readonly ping?: (signal?: AbortSignal) => Promise<Result<void, PlatformFault>>;
  readonly putDocument: (
    collection: string,
    id: string,
    document: Readonly<Record<string, unknown>>,
    options?: {
      readonly tenantId?: string | undefined;
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ) => Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>>;
  readonly getDocument: (
    collection: string,
    id: string,
    tenantId?: string,
    options?: {
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ) => Promise<Result<Readonly<Record<string, unknown>> | null, PlatformFault>>;
  readonly queryDocuments: (
    collection: string,
    options?: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string },
  ) => Promise<Result<ReadonlyArray<Readonly<Record<string, unknown>>>, PlatformFault>>;
  readonly deleteDocument: (
    collection: string,
    id: string,
    tenantId?: string,
    options?: {
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ) => Promise<Result<boolean, PlatformFault>>;
  readonly dispose?: () => Promise<void> | void;
}
