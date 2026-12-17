import { DisclosureModel } from "@voloux/ui/core";

export class DropdownMenuModel extends DisclosureModel {
  static readonly MENU_ID = "dropdown-menu";

  constructor(initialOpen = false) {
    super({
      mode: "single",
      collapsible: true,
      initialOpenIds: initialOpen ? [DropdownMenuModel.MENU_ID] : [],
    });
  }

  isMenuOpen(): boolean {
    return this.isOpen(DropdownMenuModel.MENU_ID);
  }

  syncControlledOpen(controlledOpen: boolean | undefined): void {
    if (controlledOpen === undefined) {
      return;
    }
    this.syncStateSilent((prev) => {
      const currentlyOpen = prev.openIds.includes(DropdownMenuModel.MENU_ID);
      if (currentlyOpen === controlledOpen) {
        return prev;
      }
      return { ...prev, openIds: controlledOpen ? [DropdownMenuModel.MENU_ID] : [] };
    });
  }
}
