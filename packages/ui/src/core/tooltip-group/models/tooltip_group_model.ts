import { BaseModel } from "../../mvc/index.js";

import type { TooltipEnterResult } from "../types/tooltip_enter_result.js";
import type { TooltipGroupOptions } from "../types/tooltip_group_options.js";
import type { TooltipGroupPhase } from "../types/tooltip_group_phase.js";
import type { TooltipGroupState } from "../types/tooltip_group_state.js";

export class TooltipGroupModel extends BaseModel<TooltipGroupState> {
  readonly #warmupDelayMs: number;
  readonly #cooldownWindowMs: number;
  #activeId: string | null = null;
  #phase: TooltipGroupPhase = "idle";
  #lastClosedAtMs = Number.NEGATIVE_INFINITY;

  constructor(options?: TooltipGroupOptions) {
    super({ activeId: null, phase: "idle", lastClosedAtMs: Number.NEGATIVE_INFINITY });
    this.#warmupDelayMs = options?.warmupDelayMs ?? 400;
    this.#cooldownWindowMs = options?.cooldownWindowMs ?? 300;
  }

  getActiveId(): string | null {
    return this.#activeId;
  }

  getPhase(): TooltipGroupPhase {
    return this.#phase;
  }

  enter(id: string, timestampMs: number): TooltipEnterResult {
    this.#syncCooldown(timestampMs);
    if (this.#phase === "open" || this.#phase === "cooldown") {
      this.#activeId = id;
      this.#phase = "open";
      this.#commit();
      return { activeId: this.#activeId, openImmediately: true, delayMs: 0 };
    }
    this.#activeId = id;
    this.#phase = "warming";
    this.#commit();
    return { activeId: this.#activeId, openImmediately: false, delayMs: this.#warmupDelayMs };
  }

  commitOpen(id: string, _timestampMs: number): string | null {
    if (this.#activeId === id) {
      this.#phase = "open";
      this.#commit();
      return this.#activeId;
    }
    return this.#activeId;
  }

  leave(id: string, timestampMs: number): void {
    if (this.#activeId !== id) {
      return;
    }
    if (this.#phase === "open") {
      this.#activeId = null;
      this.#phase = "cooldown";
      this.#lastClosedAtMs = timestampMs;
      this.#commit();
      return;
    }
    this.#activeId = null;
    this.#phase = "idle";
    this.#commit();
  }

  tick(timestampMs: number): TooltipGroupPhase {
    const previousPhase = this.#phase;
    this.#syncCooldown(timestampMs);
    if (this.#phase !== previousPhase) {
      this.#commit();
    }
    return this.#phase;
  }

  #syncCooldown(timestampMs: number): void {
    if (this.#phase === "cooldown" && timestampMs - this.#lastClosedAtMs > this.#cooldownWindowMs) {
      this.#phase = "idle";
    }
  }

  #commit(): void {
    this.setState({
      activeId: this.#activeId,
      phase: this.#phase,
      lastClosedAtMs: this.#lastClosedAtMs,
    });
  }
}
