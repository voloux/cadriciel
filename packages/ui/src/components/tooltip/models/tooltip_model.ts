import { DisclosureModel } from "@voloux/ui/core";

export class TooltipModel extends DisclosureModel {
  static readonly TOOLTIP_ID = "tooltip";
  static readonly WARM_GROUP_WINDOW_MS = 300;
  static #lastCloseAtMs = 0;

  constructor(initialOpen = false) {
    super({
      mode: "single",
      collapsible: true,
      initialOpenIds: initialOpen ? [TooltipModel.TOOLTIP_ID] : [],
    });
  }

  static isWithinWarmWindow(nowMs: number): boolean {
    return nowMs - TooltipModel.#lastCloseAtMs <= TooltipModel.WARM_GROUP_WINDOW_MS;
  }

  static recordCloseTimestamp(nowMs: number): void {
    TooltipModel.#lastCloseAtMs = nowMs;
  }

  isTooltipOpen(): boolean {
    return this.isOpen(TooltipModel.TOOLTIP_ID);
  }

  syncControlledOpen(controlledOpen: boolean | undefined): void {
    if (controlledOpen === undefined) {
      return;
    }
    this.syncStateSilent((prev) => {
      const currentlyOpen = prev.openIds.includes(TooltipModel.TOOLTIP_ID);
      if (currentlyOpen === controlledOpen) {
        return prev;
      }
      return { ...prev, openIds: controlledOpen ? [TooltipModel.TOOLTIP_ID] : [] };
    });
  }
}
