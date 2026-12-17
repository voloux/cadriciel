import { DisclosureModel } from "@voloux/ui/core";

export class HoverCardModel extends DisclosureModel {
  static readonly CARD_ID = "hover-card";

  constructor(initialOpen = false) {
    super({
      mode: "single",
      collapsible: true,
      initialOpenIds: initialOpen ? [HoverCardModel.CARD_ID] : [],
    });
  }

  isCardOpen(): boolean {
    return this.isOpen(HoverCardModel.CARD_ID);
  }

  syncControlledOpen(controlledOpen: boolean | undefined): void {
    if (controlledOpen === undefined) {
      return;
    }
    this.syncStateSilent((prev) => {
      const currentlyOpen = prev.openIds.includes(HoverCardModel.CARD_ID);
      if (currentlyOpen === controlledOpen) {
        return prev;
      }
      return { ...prev, openIds: controlledOpen ? [HoverCardModel.CARD_ID] : [] };
    });
  }
}
