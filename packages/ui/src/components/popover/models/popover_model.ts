import { DisclosureModel } from "@voloux/ui/core";

export class PopoverModel extends DisclosureModel {
  static readonly POPOVER_ID = "popover";

  constructor(initialOpen = false) {
    super({
      mode: "single",
      collapsible: true,
      initialOpenIds: initialOpen ? [PopoverModel.POPOVER_ID] : [],
    });
  }

  isPopoverOpen(): boolean {
    return this.isOpen(PopoverModel.POPOVER_ID);
  }

  syncControlledOpen(controlledOpen: boolean | undefined): void {
    if (controlledOpen === undefined) {
      return;
    }
    this.syncStateSilent((prev) => {
      const currentlyOpen = prev.openIds.includes(PopoverModel.POPOVER_ID);
      if (currentlyOpen === controlledOpen) {
        return prev;
      }
      return { ...prev, openIds: controlledOpen ? [PopoverModel.POPOVER_ID] : [] };
    });
  }
}
