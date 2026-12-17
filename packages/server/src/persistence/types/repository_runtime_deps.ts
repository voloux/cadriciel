import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { BoundaryInstrumentor } from "../../observability/index.js";
import type {
  CryptoProviderPort,
  KeyValueCachePort,
  RelationalStorePort,
} from "../../ports/index.js";

export interface RepositoryRuntimeDeps {
  readonly database: RelationalStorePort;
  readonly cache?: KeyValueCachePort;
  readonly crypto?: CryptoProviderPort;
  readonly ambientContext: AmbientContextStore;
  readonly clock: ClockPort;
  readonly ids: IdGeneratorPort;
  readonly instrumentor?: BoundaryInstrumentor;
  readonly maxReplicaLagMs?: number;
  readonly sessionStickinessTtlMs?: number;
  readonly fallbackToPrimaryOnReplicaError?: boolean;
}
