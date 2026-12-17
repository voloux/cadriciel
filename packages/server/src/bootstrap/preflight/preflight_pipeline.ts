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
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { PreflightReport } from "../types/preflight_report.js";

export class PreflightPipeline {
  static async run(input: {
    readonly container: DiContainer;
    readonly database: RelationalStorePort;
    readonly cache: KeyValueCachePort;
    readonly broker: BrokerPort;
    readonly crypto: CryptoProviderPort;
    readonly transport: TransportPort;
    readonly secrets?: SecretStorePort | undefined;
    readonly requires?: CapabilityRequirementMap | undefined;
    readonly moduleRequirements?:
      | ReadonlyArray<{
          readonly moduleName: string;
          readonly adapterCategory: "database" | "cache" | "broker" | "crypto" | "transport";
          readonly capabilities: readonly CapabilityName[];
        }>
      | undefined;
    readonly expectedMigrations?: Readonly<Record<string, string>> | undefined;
    readonly configErrors?: readonly string[] | undefined;
    readonly mode?: "fail-fast" | "collect-all" | undefined;
    readonly stepTimeoutMs?: number | undefined;
    readonly customChecks?:
      | ReadonlyArray<{
          readonly name: string;
          readonly run: (signal?: AbortSignal) => Promise<Result<void, PlatformFault>>;
        }>
      | undefined;
  }): Promise<PreflightReport> {
    const startMs = performance.now();
    const mode = input.mode ?? "fail-fast";
    const stepTimeoutMs =
      input.stepTimeoutMs !== undefined &&
      Number.isFinite(input.stepTimeoutMs) &&
      input.stepTimeoutMs > 0
        ? input.stepTimeoutMs
        : undefined;

    const steps: Array<{
      readonly step: string;
      readonly passed: boolean;
      readonly message: string;
      readonly durationMs: number;
    }> = [];

    const checkList: Array<{
      readonly name: string;
      readonly run: (
        signal?: AbortSignal,
      ) => Promise<{ readonly passed: boolean; readonly message: string }>;
    }> = [
      {
        name: "config-and-secrets",
        run: async (signal) => {
          if (input.configErrors !== undefined && input.configErrors.length > 0) {
            return { passed: false, message: input.configErrors.join("; ") };
          }
          if (input.secrets !== undefined) {
            const secretPing = await input.secrets.ping(signal);
            if (!secretPing.ok) {
              return {
                passed: false,
                message: `SecretStore ping failed: ${secretPing.error.message}`,
              };
            }
          }
          return { passed: true, message: "Configuration and secrets valid." };
        },
      },
      {
        name: "runtime-openssl-audit",
        run: async () => {
          await Promise.resolve();
          const pqcReport = PqcRuntimeInspector.inspect();
          const runtimeOk =
            (pqcReport.meetsNode24Floor || pqcReport.meetsNode22ShimFloor) &&
            pqcReport.meetsOpenSslFloor;
          return {
            passed: runtimeOk,
            message: runtimeOk
              ? `Node ${pqcReport.nodeVersion} / OpenSSL ${pqcReport.opensslVersion} verified (nativePqc=${String(!pqcReport.shimRequired)}).`
              : `Unsupported runtime: Node ${pqcReport.nodeVersion} / OpenSSL ${pqcReport.opensslVersion}.`,
          };
        },
      },
      {
        name: "di-and-capabilities",
        run: async () => {
          await Promise.resolve();
          const diValidation = input.container.validateGraph();
          if (!diValidation.valid) {
            return { passed: false, message: diValidation.errors.join("; ") };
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
            return { passed: false, message: capReport.diagnostics.join("; ") };
          }
          return { passed: true, message: "DI DAG and adapter capability profiles verified." };
        },
      },
      {
        name: "connectivity-and-schema",
        run: async (signal) => {
          const [dbPing, cachePing, brokerPing] = await Promise.all([
            input.database.ping(signal),
            input.cache.ping(signal),
            input.broker.ping(signal),
          ]);
          if (!dbPing.ok || !cachePing.ok || !brokerPing.ok) {
            const reasons = [
              dbPing.ok ? null : `db: ${dbPing.error.message}`,
              cachePing.ok ? null : `cache: ${cachePing.error.message}`,
              brokerPing.ok ? null : `broker: ${brokerPing.error.message}`,
            ].filter((item): item is string => item !== null);
            return { passed: false, message: reasons.join("; ") };
          }
          if (input.expectedMigrations !== undefined) {
            const driftRes = await input.database.verifySchemaChecksums(input.expectedMigrations);
            if (!driftRes.ok) {
              return { passed: false, message: driftRes.error.message };
            }
          }
          return { passed: true, message: "Adapter connectivity and schema checksums verified." };
        },
      },
      {
        name: "crypto-self-test",
        run: async () => {
          const cryptoTest = await input.crypto.selfTest();
          return {
            passed: cryptoTest.ok,
            message: cryptoTest.ok
              ? "CryptoProvider envelope and signing self-test passed."
              : cryptoTest.error.message,
          };
        },
      },
    ];

    for (const customCheck of input.customChecks ?? []) {
      checkList.push({
        name: customCheck.name,
        run: async (signal) => {
          const res = await customCheck.run(signal);
          return {
            passed: res.ok,
            message: res.ok
              ? `Custom preflight check "${customCheck.name}" passed.`
              : res.error.message,
          };
        },
      });
    }

    await checkList.reduce<Promise<boolean>>(async (chain, check) => {
      const shouldContinue = await chain;
      if (!shouldContinue) {
        return false;
      }
      const outcome = await PreflightPipeline.#executeIsolatedStep(
        check.name,
        check.run,
        stepTimeoutMs,
      );
      steps.push(outcome);
      if (!outcome.passed && mode === "fail-fast") {
        return false;
      }
      return true;
    }, Promise.resolve(true));

    return {
      ok: steps.every((item) => item.passed),
      durationMs: Math.max(0, performance.now() - startMs),
      steps,
    };
  }

  static async #executeIsolatedStep(
    stepName: string,
    fn: (signal?: AbortSignal) => Promise<{ readonly passed: boolean; readonly message: string }>,
    timeoutMs: number | undefined,
  ): Promise<{
    readonly step: string;
    readonly passed: boolean;
    readonly message: string;
    readonly durationMs: number;
  }> {
    const stepStartMs = performance.now();
    const controller = timeoutMs === undefined ? undefined : new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    try {
      const work = (async (): Promise<{ readonly passed: boolean; readonly message: string }> => {
        try {
          return await fn(controller?.signal);
        } catch (error) {
          const msg = error instanceof Error ? error.message : String(error);
          return { passed: false, message: `Preflight step "${stepName}" threw: ${msg}` };
        }
      })();

      if (timeoutMs === undefined) {
        const res = await work;
        return {
          step: stepName,
          passed: res.passed,
          message: res.message,
          durationMs: Math.max(0, performance.now() - stepStartMs),
        };
      }

      const timeoutPromise = new Promise<{ readonly passed: boolean; readonly message: string }>(
        (resolve) => {
          timer = setTimeout(() => {
            controller?.abort();
            resolve({
              passed: false,
              message: `Preflight step "${stepName}" timed out after ${timeoutMs}ms.`,
            });
          }, timeoutMs);
        },
      );

      const res = await Promise.race([work, timeoutPromise]);
      return {
        step: stepName,
        passed: res.passed,
        message: res.message,
        durationMs: Math.max(0, performance.now() - stepStartMs),
      };
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }
}
