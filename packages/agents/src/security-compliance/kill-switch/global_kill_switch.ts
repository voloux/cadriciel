import { SystemClock } from "../../contracts/index.js";

import type { ClockPort } from "../../contracts/index.js";
import type { KillSwitchEvent } from "../types/kill_switch_event.js";
import type { KillSwitchScope } from "../types/kill_switch_scope.js";

export class GlobalKillSwitch {
  readonly #activeSwitches = new Map<string, KillSwitchEvent>();
  readonly #listeners = new Set<(event: KillSwitchEvent) => void>();
  readonly #clock: ClockPort;

  constructor(clock: ClockPort = new SystemClock()) {
    this.#clock = clock;
  }

  trigger(input: {
    readonly scope: KillSwitchScope;
    readonly targetId: string;
    readonly reason: string;
    readonly triggeredBy: string;
  }): KillSwitchEvent {
    const event: KillSwitchEvent = {
      scope: input.scope,
      targetId: input.targetId,
      reason: input.reason,
      triggeredBy: input.triggeredBy,
      triggeredAtMs: this.#clock.nowMs(),
      active: true,
    };
    this.#activeSwitches.set(`${input.scope}:${input.targetId}`, event);
    for (const listener of this.#listeners) {
      listener(event);
    }
    return event;
  }

  release(scope: KillSwitchScope, targetId: string, releasedBy: string): boolean {
    const key = `${scope}:${targetId}`;
    const existing = this.#activeSwitches.get(key);
    if (existing === undefined) {
      return false;
    }
    this.#activeSwitches.delete(key);
    const releaseEvent: KillSwitchEvent = {
      scope,
      targetId,
      reason: "Kill-switch released",
      triggeredBy: releasedBy,
      triggeredAtMs: this.#clock.nowMs(),
      active: false,
    };
    for (const listener of this.#listeners) {
      listener(releaseEvent);
    }
    return true;
  }

  checkBlocked(targets: {
    readonly runId?: string;
    readonly agentSpecRef?: string;
    readonly mcpServer?: string;
    readonly tenantId?: string;
  }): KillSwitchEvent | null {
    const checks: ReadonlyArray<readonly [KillSwitchScope, string | undefined]> = [
      ["run", targets.runId],
      ["agentSpec", targets.agentSpecRef],
      ["mcpServer", targets.mcpServer],
      ["tenant", targets.tenantId],
    ];
    for (const [scope, targetId] of checks) {
      if (targetId !== undefined) {
        const hit = this.#activeSwitches.get(`${scope}:${targetId}`);
        if (hit?.active === true) {
          return hit;
        }
      }
    }
    return null;
  }

  subscribe(listener: (event: KillSwitchEvent) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  listActive(): readonly KillSwitchEvent[] {
    return [...this.#activeSwitches.values()];
  }
}
