import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AdapterCapabilities } from "../types/adapter_capabilities.js";
import type { ConsistencyTier } from "../types/consistency_tier.js";
import type { NativeEscapeHatchOptions } from "../types/native_escape_hatch_options.js";
import type { OutboxMessageRecord } from "../types/outbox_message_record.js";
import type { PaginatedResult } from "../types/paginated_result.js";
import type { QueryOptions } from "../types/query_options.js";
import type { TransactionHandle } from "../types/transaction_handle.js";

export interface RelationalStorePort {
  readonly name: string;
  readonly capabilities: AdapterCapabilities;
  readonly ping: (signal?: AbortSignal) => Promise<Result<void, PlatformFault>>;
  readonly getReplicaLagMs: () => number;
  readonly verifySchemaChecksums: (
    expected: Readonly<Record<string, string>>,
  ) => Promise<Result<void, PlatformFault>>;
  readonly findById: (
    collection: string,
    id: string,
    options?: {
      readonly tenantId?: string;
      readonly consistency?: ConsistencyTier;
      readonly includeDeleted?: boolean;
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal;
    },
  ) => Promise<Result<Readonly<Record<string, unknown>> | null, PlatformFault>>;
  readonly findMany: (
    collection: string,
    options?: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string },
  ) => Promise<Result<PaginatedResult<Readonly<Record<string, unknown>>>, PlatformFault>>;
  readonly sum: (
    collection: string,
    field: string,
    options?: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string },
  ) => Promise<Result<number, PlatformFault>>;
  readonly count: (
    collection: string,
    options?: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string },
  ) => Promise<Result<number, PlatformFault>>;
  readonly insert: (
    collection: string,
    record: Readonly<Record<string, unknown>>,
    options?: {
      readonly fencingKey?: string;
      readonly fencingToken?: number;
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal;
    },
  ) => Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>>;
  readonly update: (
    collection: string,
    id: string,
    patch: Readonly<Record<string, unknown>>,
    options?: {
      readonly tenantId?: string;
      readonly expectedVersion?: number;
      readonly fencingKey?: string;
      readonly fencingToken?: number;
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal;
    },
  ) => Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>>;
  readonly increment?: (
    collection: string,
    id: string,
    field: string,
    delta: number,
    options?: {
      readonly tenantId?: string | undefined;
      readonly expectedVersion?: number | undefined;
      readonly fencingKey?: string | undefined;
      readonly fencingToken?: number | undefined;
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ) => Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>>;
  readonly softDelete: (
    collection: string,
    id: string,
    deletedAtIso: string,
    options?: {
      readonly tenantId?: string;
      readonly expectedVersion?: number | undefined;
      readonly fencingKey?: string | undefined;
      readonly fencingToken?: number | undefined;
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal;
    },
  ) => Promise<Result<boolean, PlatformFault>>;
  readonly hardDelete: (
    collection: string,
    id: string,
    options?: {
      readonly tenantId?: string;
      readonly expectedVersion?: number | undefined;
      readonly fencingKey?: string | undefined;
      readonly fencingToken?: number | undefined;
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal;
    },
  ) => Promise<Result<boolean, PlatformFault>>;
  readonly appendOutboxMessages: (
    messages: readonly OutboxMessageRecord[],
    options?: {
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ) => Promise<Result<void, PlatformFault>>;
  readonly fetchPendingOutboxMessages: (
    batchSize: number,
    nowMs: number,
    options?: {
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ) => Promise<Result<readonly OutboxMessageRecord[], PlatformFault>>;
  readonly updateOutboxMessage: (
    id: string,
    patch: Partial<OutboxMessageRecord>,
    options?: {
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ) => Promise<Result<void, PlatformFault>>;
  readonly withNative: <TResult>(
    options: NativeEscapeHatchOptions,
    fn: (nativeClient: unknown) => Promise<TResult>,
  ) => Promise<Result<TResult, PlatformFault>>;
  readonly dispose: () => Promise<void>;
}
