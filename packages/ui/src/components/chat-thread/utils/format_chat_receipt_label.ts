import type { ChatMessageStatus } from "../types/chat_message_status.js";

export function formatChatReceiptLabel(status: ChatMessageStatus): string {
  switch (status) {
    case "sending": {
      return "Sending";
    }
    case "sent": {
      return "Sent";
    }
    case "delivered": {
      return "Delivered";
    }
    case "read": {
      return "Read";
    }
    case "failed": {
      return "Failed";
    }
  }
}
