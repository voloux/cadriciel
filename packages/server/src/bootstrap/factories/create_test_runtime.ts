import { InMemoryPqcCryptoAdapter } from "../../crypto/index.js";
import {
  InMemoryBrokerAdapter,
  InMemoryCacheAdapter,
  InMemoryDatabaseAdapter,
  InMemorySecretsAdapter,
  InMemoryTransportAdapter,
} from "../../database-cache/index.js";
import { DeterministicClock, DeterministicIdGenerator } from "../../domain/index.js";
import { InMemoryTelemetryAdapter } from "../../observability/index.js";
import { PlatformRuntime } from "../runtime/platform_runtime.js";

import type { PlatformConfig } from "../types/platform_config.js";

export function createTestRuntime(
  overrides: Partial<PlatformConfig> & { readonly controllers: PlatformConfig["controllers"] },
): {
  readonly runtime: PlatformRuntime;
  readonly clock: DeterministicClock;
  readonly ids: DeterministicIdGenerator;
  readonly database: InMemoryDatabaseAdapter;
  readonly cache: InMemoryCacheAdapter;
  readonly broker: InMemoryBrokerAdapter;
  readonly crypto: InMemoryPqcCryptoAdapter;
  readonly telemetry: InMemoryTelemetryAdapter;
  readonly transport: InMemoryTransportAdapter;
  readonly secrets: InMemorySecretsAdapter;
} {
  const defaultClock = new DeterministicClock();
  const effectiveClock = overrides.clock ?? defaultClock;
  const clock = overrides.clock instanceof DeterministicClock ? overrides.clock : defaultClock;
  const ids = new DeterministicIdGenerator();
  const database = new InMemoryDatabaseAdapter();
  const cache = new InMemoryCacheAdapter(effectiveClock);
  const broker = new InMemoryBrokerAdapter();
  const crypto = new InMemoryPqcCryptoAdapter();
  const telemetry = new InMemoryTelemetryAdapter();
  const transport = new InMemoryTransportAdapter();
  const secrets = new InMemorySecretsAdapter();

  const runtime = new PlatformRuntime({
    service: overrides.service ?? { name: "test-service", version: "0.0.1", environment: "test" },
    transport: overrides.transport ?? transport,
    database: overrides.database ?? database,
    cache: overrides.cache ?? cache,
    broker: overrides.broker ?? broker,
    crypto: overrides.crypto ?? crypto,
    telemetry: overrides.telemetry ?? telemetry,
    secrets: overrides.secrets ?? secrets,
    clock: effectiveClock,
    ids: overrides.ids ?? ids,
    ...(overrides.ambientContext === undefined ? {} : { ambientContext: overrides.ambientContext }),
    ...(overrides.authOptions === undefined ? {} : { authOptions: overrides.authOptions }),
    ...(overrides.authz === undefined ? {} : { authz: overrides.authz }),
    ...(overrides.corsAllowlist === undefined ? {} : { corsAllowlist: overrides.corsAllowlist }),
    ...(overrides.expectedMigrations === undefined
      ? {}
      : { expectedMigrations: overrides.expectedMigrations }),
    ...(overrides.requires === undefined ? {} : { requires: overrides.requires }),
    ...(overrides.settings === undefined ? {} : { settings: overrides.settings }),
    ...(overrides.configValues === undefined ? {} : { configValues: overrides.configValues }),
    ...(overrides.initialPolicies === undefined
      ? {}
      : { initialPolicies: overrides.initialPolicies }),
    ...(overrides.repositories === undefined ? {} : { repositories: overrides.repositories }),
    ...(overrides.internalServices === undefined
      ? {}
      : { internalServices: overrides.internalServices }),
    ...(overrides.services === undefined ? {} : { services: overrides.services }),
    controllers: overrides.controllers,
    ...(overrides.resilience === undefined ? {} : { resilience: overrides.resilience }),
    ...(overrides.outboxRelay === undefined ? {} : { outboxRelay: overrides.outboxRelay }),
    ...(overrides.preflight === undefined ? {} : { preflight: overrides.preflight }),
    ...(overrides.shutdown === undefined ? {} : { shutdown: overrides.shutdown }),
  });

  return { runtime, clock, ids, database, cache, broker, crypto, telemetry, transport, secrets };
}
