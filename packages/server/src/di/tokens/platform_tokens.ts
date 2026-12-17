import { createToken } from "./create_token.js";

import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type {
  AuditLedger,
  BoundaryInstrumentor,
  TelemetryPort,
} from "../../observability/index.js";
import type {
  BrokerPort,
  BucketPort,
  CryptoProviderPort,
  EntityAuthorizationPort,
  KeyValueCachePort,
  LockPort,
  RelationalStorePort,
  SearchPort,
  SecretStorePort,
  TransactionPort,
  TransportPort,
} from "../../ports/index.js";

export const PLATFORM_TOKENS = Object.freeze({
  clock: createToken<ClockPort>("platform.clock"),
  idGenerator: createToken<IdGeneratorPort>("platform.idGenerator"),
  ambientContext: createToken<AmbientContextStore>("platform.ambientContext"),
  database: createToken<RelationalStorePort>("platform.database"),
  transaction: createToken<TransactionPort>("platform.transaction"),
  cache: createToken<KeyValueCachePort>("platform.cache"),
  lock: createToken<LockPort>("platform.lock"),
  broker: createToken<BrokerPort>("platform.broker"),
  crypto: createToken<CryptoProviderPort>("platform.crypto"),
  secrets: createToken<SecretStorePort>("platform.secrets"),
  authz: createToken<EntityAuthorizationPort>("platform.authz"),
  bucket: createToken<BucketPort>("platform.bucket"),
  search: createToken<SearchPort>("platform.search"),
  transport: createToken<TransportPort>("platform.transport"),
  telemetry: createToken<TelemetryPort>("platform.telemetry"),
  auditLedger: createToken<AuditLedger>("platform.auditLedger"),
  instrumentor: createToken<BoundaryInstrumentor>("platform.instrumentor"),
});
