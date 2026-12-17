import { performance } from "node:perf_hooks";

import { CapabilityNegotiator } from "../../config/index.js";
import { PqcRuntimeInspector } from "../../crypto/index.js";

import type { CapabilityRequirementMap } from "../../config/index.js";
import type { DiContainer } from "../../di/index.js";
import type {
  BrokerPort,
  CapabilityName,
  CryptoProviderPort,
  KeyValueCachePort,
  RelationalStorePort,
  SecretStorePort,
  TransportPort,
} from "../../ports/index.js";
import type { PreflightReport } from "../types/preflight_report.js";

export class PreflightPipeline {
  static async run(input: {
    readonly container: DiContainer;
    readonly database: RelationalStorePort;
    readonly cache: KeyValueCachePort;
    readonly broker: BrokerPort;
    readonly crypto: CryptoProviderPort;
    readonly transport: TransportPort;
    readonly secrets?: SecretStorePort;
    readonly requires?: CapabilityRequirementMap;
    readonly moduleRequirements?: ReadonlyArray<{
      readonly moduleName: string;
      readonly adapterCategory: "database" | "cache" | "broker" | "crypto" | "transport";
      readonly capabilities: readonly CapabilityName[];
    }>;
    readonly expectedMigrations?: Readonly<Record<string, string>>;
    readonly configErrors?: readonly string[];
  }): Promise<PreflightReport> {
    const startMs = performance.now();
    const steps: Array<{
      readonly step: string;
      readonly passed: boolean;
      readonly message: string;
    }> = [];

    // 1. Config & secret validation
    if (input.configErrors !== undefined && input.configErrors.length > 0) {
      steps.push({
        step: "config-and-secrets",
        passed: false,
        message: input.configErrors.join("; "),
      });
      return { ok: false, durationMs: performance.now() - startMs, steps };
    }
    if (input.secrets !== undefined) {
      const secretPing = await input.secrets.ping();
      if (!secretPing.ok) {
        steps.push({
          step: "config-and-secrets",
          passed: false,
          message: `SecretStore ping failed: ${secretPing.error.message}`,
        });
        return { ok: false, durationMs: performance.now() - startMs, steps };
      }
    }
    steps.push({
      step: "config-and-secrets",
      passed: true,
      message: "Configuration and secrets valid.",
    });

    // 2. Runtime & OpenSSL audit
    const pqcReport = PqcRuntimeInspector.inspect();
    const runtimeOk =
      (pqcReport.meetsNode24Floor || pqcReport.meetsNode22ShimFloor) && pqcReport.meetsOpenSslFloor;
    steps.push({
      step: "runtime-openssl-audit",
      passed: runtimeOk,
      message: runtimeOk
        ? `Node ${pqcReport.nodeVersion} / OpenSSL ${pqcReport.opensslVersion} verified (nativePqc=${String(!pqcReport.shimRequired)}).`
        : `Unsupported runtime: Node ${pqcReport.nodeVersion} / OpenSSL ${pqcReport.opensslVersion}.`,
    });
    if (!runtimeOk) {
      return { ok: false, durationMs: performance.now() - startMs, steps };
    }

    // 3. DI graph & capability alignment
    const diValidation = input.container.validateGraph();
    if (!diValidation.valid) {
      steps.push({
        step: "di-and-capabilities",
        passed: false,
        message: diValidation.errors.join("; "),
      });
      return { ok: false, durationMs: performance.now() - startMs, steps };
    }
    const capReport = CapabilityNegotiator.verify({
      adapters: {
        database: input.database,
        cache: input.cache,
        broker: input.broker,
        crypto: input.crypto,
        transport: input.transport,
      },
      requires: input.requires ?? {},
      ...(input.moduleRequirements === undefined
        ? {}
        : { moduleRequirements: input.moduleRequirements }),
    });
    if (!capReport.satisfied) {
      steps.push({
        step: "di-and-capabilities",
        passed: false,
        message: capReport.diagnostics.join("; "),
      });
      return { ok: false, durationMs: performance.now() - startMs, steps };
    }
    steps.push({
      step: "di-and-capabilities",
      passed: true,
      message: "DI DAG and adapter capability profiles verified.",
    });

    // 4. Adapter connectivity & schema checksums
    const [dbPing, cachePing, brokerPing] = await Promise.all([
      input.database.ping(),
      input.cache.ping(),
      input.broker.ping(),
    ]);
    if (!dbPing.ok || !cachePing.ok || !brokerPing.ok) {
      const reasons = [
        dbPing.ok ? null : `db: ${dbPing.error.message}`,
        cachePing.ok ? null : `cache: ${cachePing.error.message}`,
        brokerPing.ok ? null : `broker: ${brokerPing.error.message}`,
      ].filter((item): item is string => item !== null);
      steps.push({ step: "connectivity-and-schema", passed: false, message: reasons.join("; ") });
      return { ok: false, durationMs: performance.now() - startMs, steps };
    }
    if (input.expectedMigrations !== undefined) {
      const driftRes = await input.database.verifySchemaChecksums(input.expectedMigrations);
      if (!driftRes.ok) {
        steps.push({
          step: "connectivity-and-schema",
          passed: false,
          message: driftRes.error.message,
        });
        return { ok: false, durationMs: performance.now() - startMs, steps };
      }
    }
    steps.push({
      step: "connectivity-and-schema",
      passed: true,
      message: "Adapter connectivity and schema checksums verified.",
    });

    // 5. Cryptographic self-test
    const cryptoTest = await input.crypto.selfTest();
    steps.push({
      step: "crypto-self-test",
      passed: cryptoTest.ok,
      message: cryptoTest.ok
        ? "CryptoProvider envelope and signing self-test passed."
        : cryptoTest.error.message,
    });

    return { ok: cryptoTest.ok, durationMs: performance.now() - startMs, steps };
  }
}
