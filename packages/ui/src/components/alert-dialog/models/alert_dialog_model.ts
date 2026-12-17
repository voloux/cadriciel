import { DisclosureModel } from "@voloux/ui/core";

export class AlertDialogModel extends DisclosureModel {
  static readonly DIALOG_ID = "alert-dialog";

  constructor(initialOpen = false) {
    super({
      mode: "single",
      collapsible: true,
      initialOpenIds: initialOpen ? [AlertDialogModel.DIALOG_ID] : [],
    });
  }

  isDialogOpen(): boolean {
    return this.isOpen(AlertDialogModel.DIALOG_ID);
  }

  syncOpen(open: boolean): void {
    this.syncStateSilent((prev) => {
      const currentlyOpen = prev.openIds.includes(AlertDialogModel.DIALOG_ID);
      if (currentlyOpen === open) {
        return prev;
      }
      return { ...prev, openIds: open ? [AlertDialogModel.DIALOG_ID] : [] };
    });
  }
}
