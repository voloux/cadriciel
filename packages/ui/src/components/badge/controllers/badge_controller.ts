import { BaseController } from "@voloux/ui/core";

import { BadgeModel } from "../models/badge_model.js";
import { formatBadgeCount } from "../utils/format_badge_count.js";

import type { BadgeState } from "../types/badge_state.js";

export class BadgeController extends BaseController<BadgeState, BadgeModel> {
  static readonly #BUMP_DURATION_MS = 260;

  #bumpTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(modelOrCount?: BadgeModel | number) {
    super(modelOrCount instanceof BadgeModel ? modelOrCount : new BadgeModel(modelOrCount));
  }

  static resolveContent(options: {
    readonly isDot: boolean;
    readonly count: number | undefined;
    readonly showZero: boolean;
    readonly max: number;
    readonly label: string | undefined;
    readonly isStandaloneTextChild: boolean;
    readonly children: unknown;
    readonly locale?: string | undefined;
  }): string | null {
    if (options.isDot) {
      return "";
    }
    if (options.count !== undefined) {
      if (options.count <= 0 && !options.showZero) {
        return null;
      }
      return formatBadgeCount(options.count, options.max, options.locale);
    }
    if (options.label !== undefined && options.label.length > 0) {
      return options.label;
    }
    if (options.isStandaloneTextChild) {
      const text = String(options.children);
      return text.length > 0 ? text : null;
    }
    return null;
  }

  syncCount(count: number | undefined, isMotionReduced: boolean): void {
    const startedBump = this.model.syncCount(count, isMotionReduced);
    if (startedBump) {
      this.#clearTimer();
      this.#bumpTimer = setTimeout(() => {
        this.#bumpTimer = null;
        this.model.clearBumping();
      }, BadgeController.#BUMP_DURATION_MS);
    }
  }

  protected override onUnmount(): void {
    this.#clearTimer();
  }

  #clearTimer(): void {
    if (this.#bumpTimer !== null) {
      clearTimeout(this.#bumpTimer);
      this.#bumpTimer = null;
    }
  }
}
