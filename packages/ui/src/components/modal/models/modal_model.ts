import { DisclosureModel } from "@voloux/ui/core";

export class ModalModel extends DisclosureModel {
  static readonly MODAL_ID = "modal";

  constructor(initialOpen = false) {
    super({
      mode: "single",
      collapsible: true,
      initialOpenIds: initialOpen ? [ModalModel.MODAL_ID] : [],
    });
  }

  static computeRecessionScale(nestingDepth: number): number {
    return 0.96 ** Math.max(0, nestingDepth);
  }

  static computeRecessionTranslateY(nestingDepth: number): number {
    return Math.max(0, nestingDepth) * -12;
  }

  isModalOpen(): boolean {
    return this.isOpen(ModalModel.MODAL_ID);
  }

  syncOpen(open: boolean): void {
    this.syncStateSilent((prev) => {
      const currentlyOpen = prev.openIds.includes(ModalModel.MODAL_ID);
      if (currentlyOpen === open) {
        return prev;
      }
      return { ...prev, openIds: open ? [ModalModel.MODAL_ID] : [] };
    });
  }
}
