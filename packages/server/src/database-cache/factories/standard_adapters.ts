import { InMemoryPqcCryptoAdapter } from "../../crypto/index.js";
import { HttpTransportAdapter } from "../adapters/http_transport_adapter.js";
import { InMemoryBrokerAdapter } from "../adapters/in_memory_broker_adapter.js";
import { InMemoryCacheAdapter } from "../adapters/in_memory_cache_adapter.js";
import { InMemoryDatabaseAdapter } from "../adapters/in_memory_database_adapter.js";
import { InMemoryTransportAdapter } from "../adapters/in_memory_transport_adapter.js";
import { NatsBrokerAdapter } from "../adapters/nats_broker_adapter.js";
import { PostgresAdapter } from "../adapters/postgres_adapter.js";
import { ValkeyAdapter } from "../adapters/valkey_adapter.js";

import type { AdapterRegistry } from "../types/adapter_registry.js";

export const standardAdapters: AdapterRegistry = Object.freeze({
  database: {
    postgres: (cfg: Readonly<Record<string, unknown>>) =>
      new PostgresAdapter({
        primaryUrl:
          typeof cfg["primaryUrl"] === "string" ? cfg["primaryUrl"] : "postgres://localhost/app",
      }),
    memory: () => new InMemoryDatabaseAdapter(),
  },
  cache: {
    valkey: (cfg: Readonly<Record<string, unknown>>) =>
      new ValkeyAdapter({
        nodes: Array.isArray(cfg["nodes"])
          ? cfg["nodes"].map((item) =>
              typeof item === "string" ? item : "valkey://localhost:6379",
            )
          : ["valkey://localhost:6379"],
      }),
    memory: () => new InMemoryCacheAdapter(),
  },
  broker: {
    nats: (cfg: Readonly<Record<string, unknown>>) =>
      new NatsBrokerAdapter({
        servers: Array.isArray(cfg["servers"])
          ? cfg["servers"].map((item) =>
              typeof item === "string" ? item : "nats://localhost:4222",
            )
          : ["nats://localhost:4222"],
      }),
    memory: () => new InMemoryBrokerAdapter(),
  },
  crypto: {
    "kms-pqc": () => new InMemoryPqcCryptoAdapter(),
    memory: () => new InMemoryPqcCryptoAdapter(),
  },
  transport: {
    http: (cfg: Readonly<Record<string, unknown>>) =>
      new HttpTransportAdapter({ port: typeof cfg["port"] === "number" ? cfg["port"] : 0 }),
    memory: () => new InMemoryTransportAdapter(),
  },
});
