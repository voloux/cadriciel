import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";
import { InMemoryCheckpointStore } from "../../execution/index.js";

import type { AgentPlatformError, ClockPort, Result } from "../../contracts/index.js";
import type { RunCheckpoint } from "../../execution/index.js";
import type { WormAuditEntry, WormAuditLedger } from "../../security-compliance/index.js";
import type { HaFailoverReport } from "../types/ha_failover_report.js";

export class HaReplicationCoordinator {
  static readonly MAX_RPO_SECONDS = 60;
  static readonly MAX_RTO_SECONDS = 900;
  static readonly MIN_AVAILABILITY_ZONES = 3;

  readonly #primaryRegion: string;
  readonly #secondaryRegion: string;
  readonly #activeZones: readonly string[];
  readonly #replicaCheckpoints = new InMemoryCheckpointStore();
  readonly #replicaAuditEntries: WormAuditEntry[] = [];
  readonly #clock: ClockPort;
  #lastReplicatedAtMs = 0;

  constructor(options: {
    readonly primaryRegion: string;
    readonly secondaryRegion: string;
    readonly activeZones: readonly string[];
    readonly clock?: ClockPort;
  }) {
    this.#primaryRegion = options.primaryRegion;
    this.#secondaryRegion = options.secondaryRegion;
    this.#activeZones = [...options.activeZones];
    this.#clock = options.clock ?? new SystemClock();
  }

  validateActiveActiveTopology(): Result<void, AgentPlatformError> {
    if (this.#activeZones.length < HaReplicationCoordinator.MIN_AVAILABILITY_ZONES) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          `Active-active HA requires at least 3 availability zones (configured: ${this.#activeZones.length}).`,
        ),
      );
    }
    if (this.#primaryRegion === this.#secondaryRegion) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          "Cross-region replication requires distinct primary and secondary regions.",
        ),
      );
    }
    return ok(undefined);
  }

  async replicateState(
    primaryStore: InMemoryCheckpointStore,
    primaryAudit: WormAuditLedger,
  ): Promise<{ readonly replicatedRuns: number; readonly replicatedAuditEntries: number }> {
    const runIds = primaryStore.listRunIds();
    const loaded = await Promise.all(runIds.map(async (runId) => primaryStore.loadLatest(runId)));
    const validCheckpoints = loaded.filter((cp): cp is RunCheckpoint => cp !== null);
    await Promise.all(validCheckpoints.map(async (cp) => this.#replicaCheckpoints.save(cp)));

    this.#replicaAuditEntries.length = 0;
    this.#replicaAuditEntries.push(...primaryAudit.getEntries());
    this.#lastReplicatedAtMs = this.#clock.nowMs();
    return {
      replicatedRuns: validCheckpoints.length,
      replicatedAuditEntries: this.#replicaAuditEntries.length,
    };
  }

  async executeRegionFailoverDrill(
    primaryAuditVerifier: WormAuditLedger,
    simulatedOutageRecoverySec = 12,
  ): Promise<HaFailoverReport> {
    await Promise.resolve();
    const nowMs = this.#clock.nowMs();
    const rpoSeconds =
      this.#lastReplicatedAtMs === 0
        ? 0
        : Math.max(0, Math.round((nowMs - this.#lastReplicatedAtMs) / 1000));
    const rtoSeconds = simulatedOutageRecoverySec;
    const auditEntriesVerified = primaryAuditVerifier.verifyIntegrity(this.#replicaAuditEntries);
    const checkpointsRecovered = this.#replicaCheckpoints.listRunIds().length;
    const topologyValid = this.validateActiveActiveTopology().ok;

    const passedSla =
      topologyValid &&
      rpoSeconds <= HaReplicationCoordinator.MAX_RPO_SECONDS &&
      rtoSeconds <= HaReplicationCoordinator.MAX_RTO_SECONDS &&
      auditEntriesVerified;

    return {
      primaryRegion: this.#primaryRegion,
      secondaryRegion: this.#secondaryRegion,
      activeZonesCount: this.#activeZones.length,
      rpoSeconds,
      rtoSeconds,
      checkpointsRecovered,
      auditEntriesVerified,
      passedSla,
    };
  }

  getReplicaCheckpointStore(): InMemoryCheckpointStore {
    return this.#replicaCheckpoints;
  }
}
