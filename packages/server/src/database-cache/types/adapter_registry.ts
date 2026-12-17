import type {
  BrokerPort,
  CryptoProviderPort,
  KeyValueCachePort,
  LockPort,
  RelationalStorePort,
  TransactionPort,
  TransportPort,
} from "../../ports/index.js";

export interface AdapterRegistry {
  readonly database: Readonly<
    Record<
      string,
      (config: Readonly<Record<string, unknown>>) => RelationalStorePort & TransactionPort
    >
  >;
  readonly cache: Readonly<
    Record<string, (config: Readonly<Record<string, unknown>>) => KeyValueCachePort & LockPort>
  >;
  readonly broker: Readonly<
    Record<string, (config: Readonly<Record<string, unknown>>) => BrokerPort>
  >;
  readonly crypto: Readonly<
    Record<string, (config: Readonly<Record<string, unknown>>) => CryptoProviderPort>
  >;
  readonly transport: Readonly<
    Record<string, (config: Readonly<Record<string, unknown>>) => TransportPort>
  >;
}
