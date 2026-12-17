import { BaseController } from "@voloux/ui/core";

import { SiteCollaborationSectionModel } from "../models/site_collaboration_section_model.ts";

import type { SiteToastTrigger } from "../../../types/site_toast_trigger.ts";
import type { SiteCollaborationSectionState } from "../types/site_collaboration_section_state.ts";

export class SiteCollaborationSectionController extends BaseController<
  SiteCollaborationSectionState,
  SiteCollaborationSectionModel
> {
  constructor(model: SiteCollaborationSectionModel = new SiteCollaborationSectionModel()) {
    super(model);
  }

  sendMessage(body: string, onNotify: SiteToastTrigger): void {
    const trimmed = body.trim();
    if (trimmed.length === 0) {
      return;
    }
    this.model.appendUserMessage(trimmed);
    onNotify("Message Sent", "Posted to #platform-release channel.", "brand");
  }

  setModalOpen(open: boolean): void {
    this.model.setModalOpen(open);
  }

  confirmModal(onNotify: SiteToastTrigger): void {
    this.model.setModalOpen(false);
    onNotify("Modal Confirmed", "Saved modal configuration changes.", "success");
  }

  setAlertDialogOpen(open: boolean): void {
    this.model.setAlertDialogOpen(open);
  }

  confirmAlertDialog(onNotify: SiteToastTrigger): void {
    this.model.setAlertDialogOpen(false);
    onNotify("Sandbox Archived", "Archived production sandbox safely.", "warning");
  }

  setBottomSheetOpen(open: boolean): void {
    this.model.setBottomSheetOpen(open);
  }

  copyShareLink(onNotify: SiteToastTrigger): void {
    this.model.setBottomSheetOpen(false);
    onNotify("Link Copied", "Copied shareable preview link.", "success");
  }

  setActionSheetOpen(open: boolean): void {
    this.model.setActionSheetOpen(open);
  }

  triggerExportCssAction(onNotify: SiteToastTrigger): void {
    this.model.setActionSheetOpen(false);
    onNotify("CSS Exported", "Open JSON & Audit tab on the left for full CSS.", "info");
  }

  triggerShareTeamAction(onNotify: SiteToastTrigger): void {
    this.model.setActionSheetOpen(false);
    onNotify("Shared", "Sent workspace snapshot to design team.", "success");
  }
}
