import type { CollaborationChatMessage } from "./collaboration_chat_message.ts";

export interface SiteCollaborationSectionState {
  readonly messages: readonly CollaborationChatMessage[];
  readonly modalOpen: boolean;
  readonly alertDialogOpen: boolean;
  readonly bottomSheetOpen: boolean;
  readonly actionSheetOpen: boolean;
}
