import type { DiContainer } from "../../di/index.js";
import type { TelemetryPort } from "../../observability/index.js";
import type { BrokerPort, TransportPort } from "../../ports/index.js";
import type { OutboxRelayWorker } from "../../service/index.js";
import type { EventLoopLagMonitor } from "./event_loop_lag_monitor.js";

export class GracefulShutdownCoordinator {
  readonly #transport: TransportPort;
  readonly #broker: BrokerPort;
  readonly #outboxRelay: OutboxRelayWorker;
  readonly #telemetry: TelemetryPort;
  readonly #container: DiContainer;
  readonly #lagMonitor: EventLoopLagMonitor;
  readonly #graceMs: number;
  #shuttingDown = false;

  constructor(options: {
    readonly transport: TransportPort;
    readonly broker: BrokerPort;
    readonly outboxRelay: OutboxRelayWorker;
    readonly telemetry: TelemetryPort;
    readonly container: DiContainer;
    readonly lagMonitor: EventLoopLagMonitor;
    readonly graceMs?: number;
  }) {
    this.#transport = options.transport;
    this.#broker = options.broker;
    this.#outboxRelay = options.outboxRelay;
    this.#telemetry = options.telemetry;
    this.#container = options.container;
    this.#lagMonitor = options.lagMonitor;
    this.#graceMs = options.graceMs ?? 25_000;
  }

  async shutdown(): Promise<readonly string[]> {
    if (this.#shuttingDown) {
      return [];
    }
    this.#shuttingDown = true;
    const sequence: string[] = [];

    // 1. Fail readiness probes immediately
    this.#transport.setReadiness(false);
    sequence.push("readiness-failed");

    // 2. Stop ingress acceptance & drain active requests
    await this.#transport.stop(this.#graceMs);
    sequence.push("ingress-drained");

    // 3. Pause queue consumption & outbox relay
    this.#broker.pauseConsumption();
    this.#outboxRelay.pause();
    sequence.push("queues-paused");

    // 4. Stop event loop monitor & flush telemetry
    this.#lagMonitor.stop();
    await this.#telemetry.flush();
    sequence.push("telemetry-flushed");

    // 5. Reverse-topological DI disposal & connection pool close
    await this.#container.dispose();
    sequence.push("resources-disposed");

    return sequence;
  }
}
