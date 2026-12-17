import type { CollaborationChatMessage } from "../types/collaboration_chat_message.ts";

export const collaborationInitialMessages: readonly CollaborationChatMessage[] = [
  {
    id: "m1",
    senderId: "maya",
    senderName: "Maya Lin",
    body: "Just switched the workspace preset to Liquid Glass — specular rims look super crisp.",
    timestamp: "10:12",
    isCurrentUser: false,
  },
  {
    id: "m2",
    senderId: "me",
    senderName: "You",
    body: "Confirmed — all 32 light and dark contrast pairs passed APCA strict mode.",
    timestamp: "10:14",
    isCurrentUser: true,
  },
];
