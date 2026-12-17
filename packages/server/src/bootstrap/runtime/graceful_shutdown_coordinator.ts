import { performance } from "node:perf_hooks";
import process from "node:process";

import type { DiContainer } from "../../di/index.js";
import type { TelemetryPort } from "../../observability/index.js";
import type { BrokerPort, TransportPort } from "../../ports/index.js";
import type { OutboxRelayWorker } from "../../service/index.js";
import type { EventLoopLagMonitor } from "./event_loop_lag_monitor.js";

export class GracefulShutdownCoordinator {
  static readonly #DEFAULT_SIGNALS: readonly NodeJS.Signals[] = ["SIGINT", "SIGTERM"];

  readonly #transport: TransportPort;
  readonly #broker: BrokerPort;
  readonly #outboxRelay: Pick<OutboxRelayWorker, "pause"> &
    Partial<Pick<OutboxRelayWorker, "stop">>;
  readonly #telemetry: TelemetryPort;
  readonly #container: DiContainer;
  readonly #lagMonitor: EventLoopLagMonitor;
  readonly #graceMs: number;
  readonly #hooks: ReadonlyArray<{
    readonly name: string;
    readonly run: (remainingMs: number) => Promise<void> | void;
  }>;
  readonly #onStageError: ((stage: string, error: unknown) => void) | undefined;
  readonly #onForceExit: ((signal: NodeJS.Signals) => void) | undefined;
  readonly #registeredSignalHandlers: Array<{
    readonly signal: NodeJS.Signals;
    readonly listener: () => void;
  }> = [];
  #shutdownPromise: Promise<readonly string[]> | null = null;

  constructor(options: {
    readonly transport: TransportPort;
    readonly broker: BrokerPort;
    readonly outboxRelay: Pick<OutboxRelayWorker, "pause"> &
      Partial<Pick<OutboxRelayWorker, "stop">>;
    readonly telemetry: TelemetryPort;
    readonly container: DiContainer;
    readonly lagMonitor: EventLoopLagMonitor;
    readonly graceMs?: number | undefined;
    readonly hooks?:
      | ReadonlyArray<{
          readonly name: string;
          readonly run: (remainingMs: number) => Promise<void> | void;
        }>
      | undefined;
    readonly onStageError?: ((stage: string, error: unknown) => void) | undefined;
    readonly onForceExit?: ((signal: NodeJS.Signals) => void) | undefined;
  }) {
    this.#transport = options.transport;
    this.#broker = options.broker;
    this.#outboxRelay = options.outboxRelay;
    this.#telemetry = options.telemetry;
    this.#container = options.container;
    this.#lagMonitor = options.lagMonitor;
    this.#graceMs =
      options.graceMs !== undefined && Number.isFinite(options.graceMs) && options.graceMs >= 0
        ? options.graceMs
        : 25_000;
    this.#hooks = options.hooks ?? [];
    this.#onStageError = options.onStageError;
    this.#onForceExit = options.onForceExit;
  }

  registerSignals(
    signals: readonly NodeJS.Signals[] = GracefulShutdownCoordinator.#DEFAULT_SIGNALS,
    options?: { readonly onForceExit?: ((signal: NodeJS.Signals) => void) | undefined },
  ): () => void {
    this.unregisterSignals();
    const forceExitHandler = options?.onForceExit ?? this.#onForceExit;
    for (const signal of signals) {
      const listener = (): void => {
        if (this.#shutdownPromise !== null) {
          this.#safeInvoke(() => {
            forceExitHandler?.(signal);
          });
          return;
        }
        void this.shutdown();
      };
      process.on(signal, listener);
      this.#registeredSignalHandlers.push({ signal, listener });
    }
    return () => {
      this.unregisterSignals();
    };
  }

  unregisterSignals(): void {
    for (const entry of this.#registeredSignalHandlers) {
      process.off(entry.signal, entry.listener);
    }
    this.#registeredSignalHandlers.length = 0;
  }

  async shutdown(): Promise<readonly string[]> {
    if (this.#shutdownPromise !== null) {
      return this.#shutdownPromise;
    }
    this.#shutdownPromise = this.#executeShutdown();
    return this.#shutdownPromise;
  }

  async #executeShutdown(): Promise<readonly string[]> {
    const deadlineMs = performance.now() + this.#graceMs;
    const sequence: string[] = [];

    try {
      // 1. Fail readiness probes immediately
      const readinessOk = await this.#runStage("readiness-failed", deadlineMs, () => {
        this.#transport.setReadiness(false);
      });
      if (readinessOk) {
        sequence.push("readiness-failed");
      }

      // 2. Stop ingress acceptance & drain active requests
      const ingressOk = await this.#runStage("ingress-drained", deadlineMs, async (remaining) => {
        await this.#transport.stop(remaining);
      });
      if (ingressOk) {
        sequence.push("ingress-drained");
      }

      // 3. Pause queue consumption & drain/stop outbox relay
      const brokerPausedOk = await this.#runStage("queues-paused", deadlineMs, () => {
        this.#broker.pauseConsumption();
      });
      const outboxStoppedOk = await this.#runStage(
        "queues-paused",
        deadlineMs,
        async (remaining) => {
          if (typeof this.#outboxRelay.stop === "function") {
            await this.#outboxRelay.stop(remaining);
          } else {
            this.#outboxRelay.pause();
          }
        },
      );
      if (brokerPausedOk && outboxStoppedOk) {
        sequence.push("queues-paused");
      }

      // Optional custom shutdown hooks (before telemetry flush and resource disposal)
      await this.#hooks.reduce<Promise<void>>(async (chain, hook) => {
        await chain;
        const hookOk = await this.#runStage(hook.name, deadlineMs, async (remaining) => {
          await hook.run(remaining);
        });
        if (hookOk) {
          sequence.push(hook.name);
        }
      }, Promise.resolve());

      // 4. Stop event loop monitor & flush telemetry (isolated so neither skips the other)
      const lagStoppedOk = await this.#runStage("telemetry-flushed", deadlineMs, () => {
        this.#lagMonitor.stop();
      });
      const telemetryFlushedOk = await this.#runStage("telemetry-flushed", deadlineMs, async () => {
        await this.#telemetry.flush();
      });
      if (lagStoppedOk && telemetryFlushedOk) {
        sequence.push("telemetry-flushed");
      }

      // 5. Reverse-topological DI disposal & connection pool close
      const disposedOk = await this.#runStage("resources-disposed", deadlineMs, async () => {
        await this.#container.dispose();
      });
      if (disposedOk) {
        sequence.push("resources-disposed");
      }

      return sequence;
    } finally {
      this.unregisterSignals();
    }
  }

  async #runStage(
    stageName: string,
    deadlineMs: number,
    action: (remainingMs: number) => Promise<void> | void,
  ): Promise<boolean> {
    const remainingMs = Math.max(0, Math.ceil(deadlineMs - performance.now()));
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const work = (async (): Promise<
        { readonly ok: true } | { readonly ok: false; readonly error: unknown }
      > => {
        try {
          await action(remainingMs);
          return { ok: true };
        } catch (error) {
          return { ok: false, error };
        }
      })();

      const timeoutPromise = new Promise<{ readonly ok: false; readonly error: Error }>(
        (resolve) => {
          timer = setTimeout(() => {
            resolve({
              ok: false,
              error: new Error(
                `Shutdown stage "${stageName}" exceeded grace budget (${this.#graceMs}ms).`,
              ),
            });
          }, remainingMs);
        },
      );

      const outcome = await Promise.race([work, timeoutPromise]);
      if (!outcome.ok) {
        this.#reportStageError(stageName, outcome.error);
        return false;
      }
      return true;
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }

  #reportStageError(stageName: string, error: unknown): void {
    this.#safeInvoke(() => {
      this.#onStageError?.(stageName, error);
    });
  }

  #safeInvoke(action: () => void): void {
    try {
      action();
    } catch {
      // Never allow shutdown error/signal observers to interrupt teardown.
    }
  }
}
