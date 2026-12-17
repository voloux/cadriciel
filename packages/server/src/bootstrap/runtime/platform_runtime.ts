import { HotReloadPolicyStore, LayeredConfigLoader } from "../../config/index.js";
import { ControllerExecutionPipeline } from "../../controller/index.js";
import { PqcTokenCodec } from "../../crypto/index.js";
import { DiContainer, PLATFORM_TOKENS } from "../../di/index.js";
import { SystemClock, UuidV7IdGenerator } from "../../domain/index.js";
import { AmbientContextStore } from "../../execution-context/index.js";
import { InMemoryEntityAuthorization } from "../../internal-service/index.js";
import { AuditLedger, BoundaryInstrumentor } from "../../observability/index.js";
import { err, internalFault, ok } from "../../result-pipeline/index.js";
import { OutboxRelayWorker, ResiliencePipeline, SagaCoordinator } from "../../service/index.js";
import { PreflightPipeline } from "../preflight/preflight_pipeline.js";
import { EventLoopLagMonitor } from "./event_loop_lag_monitor.js";
import { GracefulShutdownCoordinator } from "./graceful_shutdown_coordinator.js";

import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { CapabilityName, TransportRequest, TransportResponse } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { PlatformConfig } from "../types/platform_config.js";
import type { PlatformRuntimeState } from "../types/platform_runtime_state.js";
import type { PreflightReport } from "../types/preflight_report.js";

export class PlatformRuntime {
  static readonly #CAPABILITY_DEFAULT_CATEGORY: Readonly<
    Record<CapabilityName, "database" | "cache" | "broker" | "crypto" | "transport">
  > = {
    acidTransactions: "database",
    savepoints: "database",
    advisoryLocks: "database",
    fullTextSearch: "database",
    vectorSearch: "database",
    atomicIncrements: "cache",
    ttlNative: "cache",
    distributedLocks: "cache",
    singleflight: "cache",
    pqcKem: "crypto",
    pqcSigning: "crypto",
    slhDsaAudit: "crypto",
    fifoQueues: "broker",
    outboxCdc: "broker",
    tls13HybridPqc: "transport",
  };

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
  readonly resilience: ResiliencePipeline;
  readonly saga: SagaCoordinator;
  readonly pipeline: ControllerExecutionPipeline;
  readonly #shutdownCoordinator: GracefulShutdownCoordinator;
  readonly #resolvedModules = new Map<string, unknown>();
  #state: PlatformRuntimeState = "idle";
  #startPromise: Promise<Result<PreflightReport, PlatformFault>> | null = null;
  #stopPromise: Promise<readonly string[]> | null = null;
  #graphInstantiated = false;
  #routesBound = false;

  constructor(config: PlatformConfig) {
    this.config = config;
    this.clock = config.clock ?? new SystemClock();
    this.ids = config.ids ?? new UuidV7IdGenerator(this.clock);
    this.ambientContext = config.ambientContext ?? new AmbientContextStore();
    this.container = new DiContainer(this.ambientContext);
    this.policies = new HotReloadPolicyStore(config.initialPolicies);
    this.saga = new SagaCoordinator({ clock: this.clock, ids: this.ids });
    this.resilience = new ResiliencePipeline({
      clock: this.clock,
      ambientContext: this.ambientContext,
    });
    this.tokenCodec = new PqcTokenCodec({
      crypto: config.crypto,
      cache: config.cache,
      clock: this.clock,
    });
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
    this.lagMonitor = new EventLoopLagMonitor(config.resilience?.eventLoopLagSheddingMs ?? 100, {
      ...(config.resilience?.eventLoopLagResolutionMs === undefined
        ? {}
        : { resolutionMs: config.resilience.eventLoopLagResolutionMs }),
      ...(config.resilience?.eventLoopLagResetIntervalMs === undefined
        ? {}
        : { resetIntervalMs: config.resilience.eventLoopLagResetIntervalMs }),
    });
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
    const shutdownGraceMs =
      config.shutdown?.graceMs ?? config.resilience?.gracefulShutdownTimeoutMs;
    this.#shutdownCoordinator = new GracefulShutdownCoordinator({
      transport: config.transport,
      broker: config.broker,
      outboxRelay: this.outboxRelay,
      telemetry: config.telemetry,
      container: this.container,
      lagMonitor: this.lagMonitor,
      ...(shutdownGraceMs === undefined ? {} : { graceMs: shutdownGraceMs }),
      ...(config.shutdown?.hooks === undefined ? {} : { hooks: config.shutdown.hooks }),
      ...(config.shutdown?.onStageError === undefined
        ? {}
        : { onStageError: config.shutdown.onStageError }),
      ...(config.shutdown?.onForceExit === undefined
        ? {}
        : { onForceExit: config.shutdown.onForceExit }),
    });

    this.#registerBaseBindings();
  }

  get state(): PlatformRuntimeState {
    return this.#state;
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
        if (!this.container.isFrozen && !this.container.has(item.settingDef.token)) {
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
        const byCategory = new Map<
          "database" | "cache" | "broker" | "crypto" | "transport",
          CapabilityName[]
        >();
        for (const cap of svc.requiredCapabilities) {
          const category = this.#resolveCapabilityCategory(cap);
          const bucket = byCategory.get(category) ?? [];
          bucket.push(cap);
          byCategory.set(category, bucket);
        }
        for (const [adapterCategory, capabilities] of byCategory) {
          moduleRequirements.push({ moduleName: svc.name, adapterCategory, capabilities });
        }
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
      ...(this.config.preflight?.mode === undefined ? {} : { mode: this.config.preflight.mode }),
      ...(this.config.preflight?.stepTimeoutMs === undefined
        ? {}
        : { stepTimeoutMs: this.config.preflight.stepTimeoutMs }),
      ...(this.config.preflight?.customChecks === undefined
        ? {}
        : { customChecks: this.config.preflight.customChecks }),
    });
  }

  async start(): Promise<Result<PreflightReport, PlatformFault>> {
    if (this.#state === "running") {
      return ok({ ok: true, durationMs: 0, steps: [] });
    }
    if (this.#state === "starting" && this.#startPromise !== null) {
      return this.#startPromise;
    }
    if (this.#state === "stopping" || this.#state === "stopped") {
      return err({
        code: "RUNTIME_STOPPED",
        faultClass: "DomainConflict",
        message: `Cannot start PlatformRuntime while in "${this.#state}" state.`,
        retryable: false,
      });
    }

    this.#state = "starting";
    const startPromise = this.#executeStart();
    this.#startPromise = startPromise;
    return startPromise;
  }

  async stop(): Promise<readonly string[]> {
    if (this.#stopPromise !== null) {
      return this.#stopPromise;
    }
    if (this.#state === "starting" && this.#startPromise !== null) {
      try {
        await this.#startPromise;
      } catch {
        // Proceed with shutdown even if startup threw.
      }
    }
    this.#state = "stopping";
    const stopPromise = (async (): Promise<readonly string[]> => {
      try {
        return await this.#shutdownCoordinator.shutdown();
      } finally {
        this.#state = "stopped";
      }
    })();
    this.#stopPromise = stopPromise;
    return stopPromise;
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

  async #executeStart(): Promise<Result<PreflightReport, PlatformFault>> {
    try {
      const report = await this.runPreflight();
      if (!report.ok) {
        this.#state = "idle";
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

      if (!this.container.isFrozen) {
        this.container.freeze();
      }
      if (!this.#graphInstantiated) {
        this.#instantiateApplicationGraph();
        this.#graphInstantiated = true;
      }
      if (!this.#routesBound) {
        this.#bindControllerRoutes();
        this.#routesBound = true;
      }

      this.lagMonitor.start();
      const autoStartOutbox = this.config.outboxRelay?.autoStart === true;
      if (autoStartOutbox) {
        this.outboxRelay.start();
      }

      let started: Result<void, PlatformFault>;
      try {
        started = await this.config.transport.start();
      } catch (error) {
        await this.#rollbackStartedBackgroundWorkers(autoStartOutbox);
        this.#state = "idle";
        return err(
          internalFault(
            undefined,
            `Transport start threw: ${error instanceof Error ? error.message : String(error)}`,
          ),
        );
      }

      if (!started.ok) {
        await this.#rollbackStartedBackgroundWorkers(autoStartOutbox);
        this.#state = "idle";
        return err(started.error);
      }

      this.#state = "running";
      return ok(report);
    } catch (error) {
      await this.#rollbackStartedBackgroundWorkers(this.config.outboxRelay?.autoStart === true);
      this.#state = "idle";
      return err(
        internalFault(
          undefined,
          `Platform startup failed: ${error instanceof Error ? error.message : String(error)}`,
        ),
      );
    } finally {
      this.#startPromise = null;
    }
  }

  async #rollbackStartedBackgroundWorkers(stopOutbox: boolean): Promise<void> {
    try {
      this.lagMonitor.stop();
    } catch {
      // Best-effort rollback of lag monitor.
    }
    if (stopOutbox) {
      try {
        await this.outboxRelay.stop(1000);
      } catch {
        this.outboxRelay.pause();
      }
    }
  }

  #resolveCapabilityCategory(
    cap: CapabilityName,
  ): "database" | "cache" | "broker" | "crypto" | "transport" {
    const adapters: ReadonlyArray<
      readonly [
        "database" | "cache" | "broker" | "crypto" | "transport",
        { readonly capabilities: Readonly<Partial<Record<CapabilityName, boolean>>> },
      ]
    > = [
      ["database", this.config.database],
      ["cache", this.config.cache],
      ["broker", this.config.broker],
      ["crypto", this.config.crypto],
      ["transport", this.config.transport],
    ];
    for (const [category, adapter] of adapters) {
      if (adapter.capabilities[cap] === true) {
        return category;
      }
    }
    return PlatformRuntime.#CAPABILITY_DEFAULT_CATEGORY[cap];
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
            saga: this.saga,
            resilience: this.resilience,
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
      if (contract.protocol === "ws" || contract.protocol === "sse") {
        this.config.transport.registerStreamRoute(contract.protocol, contract.path, (request) =>
          this.pipeline.executeStream(controller, moduleRecord, request),
        );
        continue;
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
