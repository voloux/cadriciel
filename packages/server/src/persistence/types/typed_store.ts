import type { AggregateRoot } from "../../domain/index.js";
import type {
  ConsistencyTier,
  NativeEscapeHatchOptions,
  PaginatedResult,
  QueryOptions,
} from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { NumericKeys } from "./numeric_keys.js";

export interface TypedStore<TRecord extends object> {
  readonly findById: (
    id: string,
    options?: {
      readonly consistency?: ConsistencyTier;
      readonly includeDeleted?: boolean;
      readonly signal?: AbortSignal;
    },
  ) => Promise<Result<TRecord | null, PlatformFault>>;
  readonly findMany: (
    options?: QueryOptions<TRecord>,
  ) => Promise<Result<PaginatedResult<TRecord>, PlatformFault>>;
  readonly sum: (
    field: NumericKeys<TRecord> & string,
    options?: QueryOptions<TRecord>,
  ) => Promise<Result<number, PlatformFault>>;
  readonly count: (options?: QueryOptions<TRecord>) => Promise<Result<number, PlatformFault>>;
  readonly insert: (
    record: TRecord,
    options?: { readonly fencingKey?: string; readonly signal?: AbortSignal },
  ) => Promise<Result<TRecord, PlatformFault>>;
  readonly update: (
    id: string,
    patch: Partial<TRecord>,
    options?: {
      readonly expectedVersion?: number;
      readonly fencingKey?: string;
      readonly signal?: AbortSignal;
    },
  ) => Promise<Result<TRecord, PlatformFault>>;
  readonly softDelete: (
    id: string,
    options?: {
      readonly expectedVersion?: number;
      readonly fencingKey?: string;
      readonly signal?: AbortSignal;
    },
  ) => Promise<Result<boolean, PlatformFault>>;
  readonly hardDelete: (
    id: string,
    options?: {
      readonly expectedVersion?: number;
      readonly fencingKey?: string;
      readonly signal?: AbortSignal;
    },
  ) => Promise<Result<boolean, PlatformFault>>;
  readonly saveAggregate: (
    aggregate: AggregateRoot<string, Readonly<Record<string, unknown>>>,
    record: TRecord,
    options?: {
      readonly isNew?: boolean;
      readonly expectedVersion?: number;
      readonly fencingKey?: string;
      readonly eventTopic?: string;
      readonly signal?: AbortSignal;
    },
  ) => Promise<Result<TRecord, PlatformFault>>;
  readonly withNative: <TResult>(
    options: NativeEscapeHatchOptions,
    fn: (nativeClient: unknown) => Promise<TResult>,
  ) => Promise<Result<TResult, PlatformFault>>;
}
