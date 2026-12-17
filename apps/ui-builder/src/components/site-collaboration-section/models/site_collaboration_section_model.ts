import { BaseModel } from "@voloux/ui/core";

import { collaborationInitialMessages } from "../constants/collaboration_initial_messages.ts";

import type { SiteCollaborationSectionState } from "../types/site_collaboration_section_state.ts";

export class SiteCollaborationSectionModel extends BaseModel<SiteCollaborationSectionState> {
  constructor() {
    super({
      messages: collaborationInitialMessages,
      modalOpen: false,
      alertDialogOpen: false,
      bottomSheetOpen: false,
      actionSheetOpen: false,
    });
  }

  appendUserMessage(body: string): void {
    this.updateState((prev) => ({
      ...prev,
      messages: [
        ...prev.messages,
        {
          id: `m-${prev.messages.length + 1}`,
          senderId: "me",
          senderName: "You",
          body,
          timestamp: "Just now",
          isCurrentUser: true,
        },
      ],
    }));
  }

  setModalOpen(modalOpen: boolean): void {
    this.updateState((prev) => (prev.modalOpen === modalOpen ? prev : { ...prev, modalOpen }));
  }

  setAlertDialogOpen(alertDialogOpen: boolean): void {
    this.updateState((prev) =>
      prev.alertDialogOpen === alertDialogOpen ? prev : { ...prev, alertDialogOpen },
    );
  }

  setBottomSheetOpen(bottomSheetOpen: boolean): void {
    this.updateState((prev) =>
      prev.bottomSheetOpen === bottomSheetOpen ? prev : { ...prev, bottomSheetOpen },
    );
  }

  setActionSheetOpen(actionSheetOpen: boolean): void {
    this.updateState((prev) =>
      prev.actionSheetOpen === actionSheetOpen ? prev : { ...prev, actionSheetOpen },
    );
  }
}
