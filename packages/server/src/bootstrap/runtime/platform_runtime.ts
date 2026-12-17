import { HotReloadPolicyStore, LayeredConfigLoader } from "../../config/index.js";
import { ControllerExecutionPipeline } from "../../controller/index.js";
import { PqcTokenCodec } from "../../crypto/index.js";
import { DiContainer, PLATFORM_TOKENS } from "../../di/index.js";
import { SystemClock, UuidV7IdGenerator } from "../../domain/index.js";
import { AmbientContextStore } from "../../execution-context/index.js";
import { InMemoryEntityAuthorization } from "../../internal-service/index.js";
import { AuditLedger, BoundaryInstrumentor } from "../../observability/index.js";
import { err, ok } from "../../result-pipeline/index.js";
import { OutboxRelayWorker, ResiliencePipeline, SagaCoordinator } from "../../service/index.js";
import { PreflightPipeline } from "../preflight/preflight_pipeline.js";
import { EventLoopLagMonitor } from "./event_loop_lag_monitor.js";
import { GracefulShutdownCoordinator } from "./graceful_shutdown_coordinator.js";

import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { CapabilityName, TransportRequest, TransportResponse } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { PlatformConfig } from "../types/platform_config.js";
import type { PreflightReport } from "../types/preflight_report.js";

export class PlatformRuntime {
  readonly config: PlatformConfig;
  readonly container: DiContainer;
  readonly ambientContext: AmbientContextStore;
  readonly clock: ClockPort;
  readonly ids: IdGeneratorPort;
  readonly tokenCodec: PqcTokenCodec;
  readonly auditLedger: AuditLedger;
  readonly instrumentor: BoundaryInstrumentor;
  readonly outboxRelay: OutboxRelayWorker;
  readonly lagMonitor: EventLoopLagMonitor;
  readonly policies: HotReloadPolicyStore;
  readonly pipeline: ControllerExecutionPipeline;
  readonly #shutdownCoordinator: GracefulShutdownCoordinator;
  readonly #resolvedModules = new Map<string, unknown>();
  #started = false;

  constructor(config: PlatformConfig) {
    this.config = config;
    this.clock = config.clock ?? new SystemClock();
    this.ids = config.ids ?? new UuidV7IdGenerator(this.clock);
    this.ambientContext = config.ambientContext ?? new AmbientContextStore();
    this.container = new DiContainer(this.ambientContext);
    this.policies = new HotReloadPolicyStore();
    this.tokenCodec = new PqcTokenCodec({ crypto: config.crypto, cache: config.cache });
    this.auditLedger = new AuditLedger({
      clock: this.clock,
      ids: this.ids,
      ambientContext: this.ambientContext,
      crypto: config.crypto,
      signProfile: "auditSigning",
    });
    this.instrumentor = new BoundaryInstrumentor({
      telemetry: config.telemetry,
      ambientContext: this.ambientContext,
      clock: this.clock,
    });
    this.outboxRelay = new OutboxRelayWorker({
      database: config.database,
      broker: config.broker,
      clock: this.clock,
      ...(config.outboxRelay?.batchSize === undefined
        ? {}
        : { batchSize: config.outboxRelay.batchSize }),
      ...(config.outboxRelay?.pollIntervalMs === undefined
        ? {}
        : { pollIntervalMs: config.outboxRelay.pollIntervalMs }),
    });
    this.lagMonitor = new EventLoopLagMonitor(config.resilience?.eventLoopLagSheddingMs ?? 100);
    this.pipeline = new ControllerExecutionPipeline({
      ambientContext: this.ambientContext,
      clock: this.clock,
      ids: this.ids,
      telemetry: config.telemetry,
      instrumentor: this.instrumentor,
      audit: this.auditLedger,
      tokenCodec: this.tokenCodec,
      cache: config.cache,
      lockPort: config.cache,
      ...(config.authOptions === undefined ? {} : { authOptions: config.authOptions }),
      ...(config.corsAllowlist === undefined ? {} : { corsAllowlist: config.corsAllowlist }),
      isOverloaded: () => this.lagMonitor.isOverloaded(),
    });
    this.#shutdownCoordinator = new GracefulShutdownCoordinator({
      transport: config.transport,
      broker: config.broker,
      outboxRelay: this.outboxRelay,
      telemetry: config.telemetry,
      container: this.container,
      lagMonitor: this.lagMonitor,
      ...(config.resilience?.gracefulShutdownTimeoutMs === undefined
        ? {}
        : { graceMs: config.resilience.gracefulShutdownTimeoutMs }),
    });

    this.#registerBaseBindings();
  }

  async runPreflight(): Promise<PreflightReport> {
    const configErrors: string[] = [];
    const hydratedSettings = await Promise.all(
      (this.config.settings ?? []).map(async (settingDef) => {
        const res = await LayeredConfigLoader.hydrateSettings(
          settingDef,
          this.config.configValues ?? {},
          this.config.secrets,
        );
        return { settingDef, res };
      }),
    );

    for (const item of hydratedSettings) {
      if (!item.res.ok) {
        configErrors.push(item.res.error.message);
      } else {
        const resolvedSettingValue = item.res.value;
        if (!this.container.has(item.settingDef.token)) {
          this.container.register({
            token: item.settingDef.token,
            lifecycle: "singleton",
            factory: () => resolvedSettingValue,
          });
        }
        this.#resolvedModules.set(item.settingDef.name, resolvedSettingValue);
      }
    }

    const moduleRequirements: Array<{
      readonly moduleName: string;
      readonly adapterCategory: "database" | "cache" | "broker" | "crypto" | "transport";
      readonly capabilities: readonly CapabilityName[];
    }> = [];
    for (const repo of this.config.repositories ?? []) {
      if (repo.requiredCapabilities.length > 0) {
        moduleRequirements.push({
          moduleName: repo.name,
          adapterCategory: "database",
          capabilities: repo.requiredCapabilities,
        });
      }
    }
    for (const svc of this.config.services ?? []) {
      if (svc.requiredCapabilities.length > 0) {
        moduleRequirements.push({
          moduleName: svc.name,
          adapterCategory: "database",
          capabilities: svc.requiredCapabilities,
        });
      }
    }

    return PreflightPipeline.run({
      container: this.container,
      database: this.config.database,
      cache: this.config.cache,
      broker: this.config.broker,
      crypto: this.config.crypto,
      transport: this.config.transport,
      ...(this.config.secrets === undefined ? {} : { secrets: this.config.secrets }),
      ...(this.config.requires === undefined ? {} : { requires: this.config.requires }),
      moduleRequirements,
      ...(this.config.expectedMigrations === undefined
        ? {}
        : { expectedMigrations: this.config.expectedMigrations }),
      configErrors,
    });
  }

  async start(): Promise<Result<PreflightReport, PlatformFault>> {
    if (this.#started) {
      return ok({ ok: true, durationMs: 0, steps: [] });
    }
    const report = await this.runPreflight();
    if (!report.ok) {
      const failedSteps = report.steps
        .filter((s) => !s.passed)
        .map((s) => `${s.step}: ${s.message}`)
        .join(" | ");
      return err({
        code: "PREFLIGHT_FAILED",
        faultClass: "InternalFault",
        message: `Platform preflight failed: ${failedSteps}`,
        retryable: false,
      });
    }

    this.container.freeze();
    this.#instantiateApplicationGraph();
    this.#bindControllerRoutes();
    this.lagMonitor.start();
    if (this.config.outboxRelay?.autoStart === true) {
      this.outboxRelay.start();
    }

    const started = await this.config.transport.start();
    if (!started.ok) {
      return err(started.error);
    }
    this.#started = true;
    return ok(report);
  }

  async stop(): Promise<readonly string[]> {
    this.#started = false;
    return this.#shutdownCoordinator.shutdown();
  }

  async dispatch(request: TransportRequest): Promise<TransportResponse> {
    if (this.config.transport.dispatch === undefined) {
      throw new Error(
        `Transport "${this.config.transport.name}" does not support direct dispatch.`,
      );
    }
    return this.config.transport.dispatch(request);
  }

  getAddress(): { readonly host: string; readonly port: number } | null {
    return this.config.transport.getAddress();
  }

  #registerBaseBindings(): void {
    const authz = this.config.authz ?? new InMemoryEntityAuthorization();
    this.container.register({
      token: PLATFORM_TOKENS.clock,
      lifecycle: "singleton",
      factory: () => this.clock,
    });
    this.container.register({
      token: PLATFORM_TOKENS.idGenerator,
      lifecycle: "singleton",
      factory: () => this.ids,
    });
    this.container.register({
      token: PLATFORM_TOKENS.ambientContext,
      lifecycle: "singleton",
      factory: () => this.ambientContext,
    });
    this.container.register({
      token: PLATFORM_TOKENS.database,
      lifecycle: "singleton",
      factory: () => this.config.database,
      dispose: async (db) => db.dispose(),
    });
    this.container.register({
      token: PLATFORM_TOKENS.transaction,
      lifecycle: "singleton",
      factory: () => this.config.database,
    });
    this.container.register({
      token: PLATFORM_TOKENS.cache,
      lifecycle: "singleton",
      factory: () => this.config.cache,
      dispose: async (cache) => cache.dispose(),
    });
    this.container.register({
      token: PLATFORM_TOKENS.lock,
      lifecycle: "singleton",
      factory: () => this.config.cache,
    });
    this.container.register({
      token: PLATFORM_TOKENS.broker,
      lifecycle: "singleton",
      factory: () => this.config.broker,
      dispose: async (broker) => broker.dispose(),
    });
    this.container.register({
      token: PLATFORM_TOKENS.crypto,
      lifecycle: "singleton",
      factory: () => this.config.crypto,
    });
    this.container.register({
      token: PLATFORM_TOKENS.authz,
      lifecycle: "singleton",
      factory: () => authz,
    });
    if (this.config.secrets !== undefined) {
      const secrets = this.config.secrets;
      this.container.register({
        token: PLATFORM_TOKENS.secrets,
        lifecycle: "singleton",
        factory: () => secrets,
        dispose: async (store) => store.dispose(),
      });
    }

    for (const repo of this.config.repositories ?? []) {
      this.container.register({
        token: repo.token,
        lifecycle: repo.lifecycle,
        dependencies: [PLATFORM_TOKENS.database, PLATFORM_TOKENS.cache, PLATFORM_TOKENS.crypto],
        factory: () =>
          repo.createInstance({
            database: this.config.database,
            cache: this.config.cache,
            crypto: this.config.crypto,
            ambientContext: this.ambientContext,
            clock: this.clock,
            ids: this.ids,
            instrumentor: this.instrumentor,
            ...(this.config.resilience?.maxReplicaLagMs === undefined
              ? {}
              : { maxReplicaLagMs: this.config.resilience.maxReplicaLagMs }),
          }),
      });
    }

    for (const internalSvc of this.config.internalServices ?? []) {
      this.container.register({
        token: internalSvc.token,
        lifecycle: internalSvc.lifecycle,
        dependencies: [
          PLATFORM_TOKENS.lock,
          PLATFORM_TOKENS.authz,
          ...internalSvc.dependencies.map((dep) => dep.token),
        ],
        factory: (resolve) => {
          const depValues: Record<string, unknown> = {};
          for (const dep of internalSvc.dependencies) {
            depValues[dep.name] = resolve(dep.token);
          }
          return internalSvc.createInstance(depValues, {
            lockPort: this.config.cache,
            authz,
            ambientContext: this.ambientContext,
            clock: this.clock,
            ids: this.ids,
            audit: this.auditLedger,
            instrumentor: this.instrumentor,
          });
        },
      });
    }

    const saga = new SagaCoordinator({ clock: this.clock, ids: this.ids });
    const resilience = new ResiliencePipeline({
      clock: this.clock,
      ambientContext: this.ambientContext,
    });
    for (const svc of this.config.services ?? []) {
      this.container.register({
        token: svc.token,
        lifecycle: svc.lifecycle,
        dependencies: [
          PLATFORM_TOKENS.transaction,
          PLATFORM_TOKENS.database,
          PLATFORM_TOKENS.broker,
          ...svc.dependencies.map((dep) => dep.token),
        ],
        factory: (resolve) => {
          const depValues: Record<string, unknown> = {};
          for (const dep of svc.dependencies) {
            depValues[dep.name] = resolve(dep.token);
          }
          return svc.createInstance(depValues, {
            transactionPort: this.config.database,
            database: this.config.database,
            broker: this.config.broker,
            ambientContext: this.ambientContext,
            clock: this.clock,
            ids: this.ids,
            instrumentor: this.instrumentor,
            saga,
            resilience,
          });
        },
      });
    }
  }

  #instantiateApplicationGraph(): void {
    for (const repo of this.config.repositories ?? []) {
      this.#resolvedModules.set(repo.name, this.container.resolve(repo.token));
    }
    for (const internalSvc of this.config.internalServices ?? []) {
      this.#resolvedModules.set(internalSvc.name, this.container.resolve(internalSvc.token));
    }
    for (const svc of this.config.services ?? []) {
      this.#resolvedModules.set(svc.name, this.container.resolve(svc.token));
    }
  }

  #bindControllerRoutes(): void {
    const moduleRecord: Record<string, unknown> = {};
    for (const [key, val] of this.#resolvedModules) {
      moduleRecord[key] = val;
    }

    for (const controller of this.config.controllers) {
      const { contract } = controller;
      if (
        (contract.protocol === "ws" || contract.protocol === "sse") &&
        controller.stream !== undefined
      ) {
        const streamHandler = controller.stream;
        this.config.transport.registerStreamRoute(contract.protocol, contract.path, (request) => {
          const rawInput = { ...request.query, ...request.params };
          const parsed = contract.input.parse(rawInput);
          const inputVal = parsed.ok ? parsed.value : rawInput;
          const depsRecord: Record<string, unknown> = {};
          for (const [key, dep] of Object.entries(controller.inject)) {
            depsRecord[key] = moduleRecord[dep.name];
          }
          return streamHandler({
            input: inputVal,
            deps: depsRecord,
            context: {
              correlationId: this.ids.nextId(),
              traceId: this.ids.nextId().replaceAll("-", ""),
              spanId: this.ids.nextId().replaceAll("-", "").slice(0, 16),
              tenantId: request.headers["x-tenant-id"] ?? null,
              tenantTier: "standard",
              actor: null,
              deadlineSignal: request.signal,
              deadlineAtMonotonicMs: this.clock.monotonicMs() + (contract.timeoutMs ?? 30_000),
              idempotencyKey: null,
              activeTransaction: null,
              isPublicRoute: true,
              recentWrites: new Map(),
              fencingTokens: new Map(),
            },
            request,
          });
        });
      }

      this.config.transport.registerRoute(
        contract.protocol,
        contract.method ?? "POST",
        contract.path,
        async (request) => this.pipeline.execute(controller, moduleRecord, request),
      );
    }
  }
}
