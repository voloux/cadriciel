import type { TooltipGroupMachine } from "../types/tooltip-group-machine.js";

export function createTooltipGroupMachine(options?: {
  readonly warmupDelayMs?: number | undefined;
  readonly cooldownWindowMs?: number | undefined;
}): TooltipGroupMachine {
  const warmupDelayMs = options?.warmupDelayMs ?? 400;
  const cooldownWindowMs = options?.cooldownWindowMs ?? 300;

  let activeId: string | null = null;
  let state: "idle" | "warming" | "open" | "cooldown" = "idle";
  let lastClosedAtMs = -Infinity;

  function syncCooldown(timestampMs: number): void {
    if (state === "cooldown" && timestampMs - lastClosedAtMs > cooldownWindowMs) {
      state = "idle";
    }
  }

  function enter(
    id: string,
    timestampMs: number,
  ): {
    readonly activeId: string | null;
    readonly openImmediately: boolean;
    readonly delayMs: number;
  } {
    syncCooldown(timestampMs);
    if (state === "open" || state === "cooldown") {
      activeId = id;
      state = "open";
      return { activeId, openImmediately: true, delayMs: 0 };
    }
    activeId = id;
    state = "warming";
    return { activeId, openImmediately: false, delayMs: warmupDelayMs };
  }

  function commitOpen(id: string, _timestampMs: number): string | null {
    if (activeId === id) {
      state = "open";
      return activeId;
    }
    return activeId;
  }

  function leave(id: string, timestampMs: number): void {
    if (activeId !== id) {
      return;
    }
    if (state === "open") {
      activeId = null;
      state = "cooldown";
      lastClosedAtMs = timestampMs;
      return;
    }
    activeId = null;
    state = "idle";
  }

  function tick(timestampMs: number): "idle" | "warming" | "open" | "cooldown" {
    syncCooldown(timestampMs);
    return state;
  }

  return { getActiveId: () => activeId, getState: () => state, enter, commitOpen, leave, tick };
}
