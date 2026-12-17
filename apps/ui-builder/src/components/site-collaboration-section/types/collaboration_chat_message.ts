import type { ComponentProps } from "react";

import type { ChatThread } from "@voloux/ui";

export type CollaborationChatMessage = ComponentProps<typeof ChatThread>["messages"][number];
