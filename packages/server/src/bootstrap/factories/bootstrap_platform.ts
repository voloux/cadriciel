import { LayeredConfigLoader } from "../../config/index.js";
import { InMemoryTelemetryAdapter } from "../../observability/index.js";
import { WorkloadIdentityDetector } from "../identity/workload_identity_detector.js";
import { PlatformRuntime } from "../runtime/platform_runtime.js";

import type { BootstrapPlatformOptions } from "../types/bootstrap_platform_options.js";
import type { WorkloadIdentityInfo } from "../types/workload_identity_info.js";

export async function bootstrapPlatform(
  options: BootstrapPlatformOptions,
): Promise<{
  readonly identity: WorkloadIdentityInfo;
  readonly runtime: PlatformRuntime;
  readonly resolvedConfig: Readonly<Record<string, unknown>>;
}> {
  const identity = WorkloadIdentityDetector.detect(options.env);
  const environment =
    options.environment ?? (identity.provider === "local" ? "development" : "production");
  const configRes = await LayeredConfigLoader.load(
    {
      environment,
      defaults: {
        adapters: {
          database: { type: "memory" },
          cache: { type: "memory" },
          broker: { type: "memory" },
          crypto: { type: "memory" },
          transport: { type: "memory" },
        },
      },
      ...(options.cloudConfigDocument === undefined
        ? {}
        : { envOverlay: options.cloudConfigDocument }),
      ...(options.env === undefined ? {} : { envVars: options.env }),
    },
    options.secretStore,
  );
  if (!configRes.ok) {
    throw new Error(`Bootstrap configuration resolution failed: ${configRes.error.message}`);
  }

  const resolvedConfig = configRes.value;
  const adaptersSection: Record<string, unknown> =
    typeof resolvedConfig["adapters"] === "object" && resolvedConfig["adapters"] !== null
      ? { ...resolvedConfig["adapters"] }
      : {};

  const readAdapterSpec = (
    key: string,
  ): { readonly type: string; readonly cfg: Readonly<Record<string, unknown>> } => {
    const raw = adaptersSection[key];
    if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
      const rec: Record<string, unknown> = { ...raw };
      const type = typeof rec["type"] === "string" ? rec["type"] : "memory";
      return { type, cfg: rec };
    }
    return { type: "memory", cfg: {} };
  };

  const dbSpec = readAdapterSpec("database");
  const cacheSpec = readAdapterSpec("cache");
  const brokerSpec = readAdapterSpec("broker");
  const cryptoSpec = readAdapterSpec("crypto");
  const transportSpec = readAdapterSpec("transport");

  const dbFactory = options.adapters.database[dbSpec.type];
  const cacheFactory = options.adapters.cache[cacheSpec.type];
  const brokerFactory = options.adapters.broker[brokerSpec.type];
  const cryptoFactory = options.adapters.crypto[cryptoSpec.type];
  const transportFactory = options.adapters.transport[transportSpec.type];

  if (
    dbFactory === undefined ||
    cacheFactory === undefined ||
    brokerFactory === undefined ||
    cryptoFactory === undefined ||
    transportFactory === undefined
  ) {
    throw new Error(
      `Bootstrap failed: one or more configured adapter types (${dbSpec.type}, ${cacheSpec.type}, ${brokerSpec.type}, ${cryptoSpec.type}, ${transportSpec.type}) are not registered.`,
    );
  }

  const runtime = new PlatformRuntime({
    service: { name: options.serviceName, version: options.version ?? "1.0.0", environment },
    database: dbFactory(dbSpec.cfg),
    cache: cacheFactory(cacheSpec.cfg),
    broker: brokerFactory(brokerSpec.cfg),
    crypto: cryptoFactory(cryptoSpec.cfg),
    transport: transportFactory(transportSpec.cfg),
    telemetry: new InMemoryTelemetryAdapter(),
    ...(options.secretStore === undefined ? {} : { secrets: options.secretStore }),
    ...(options.requires === undefined ? {} : { requires: options.requires }),
    ...(options.settings === undefined ? {} : { settings: options.settings }),
    configValues: resolvedConfig,
    ...(options.repositories === undefined ? {} : { repositories: options.repositories }),
    ...(options.internalServices === undefined
      ? {}
      : { internalServices: options.internalServices }),
    ...(options.services === undefined ? {} : { services: options.services }),
    controllers: options.controllers,
    ...(options.authOptions === undefined ? {} : { authOptions: options.authOptions }),
    ...(options.expectedMigrations === undefined
      ? {}
      : { expectedMigrations: options.expectedMigrations }),
  });

  return { identity, runtime, resolvedConfig };
}
