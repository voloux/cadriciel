import type { ReactNode } from "react";

import type { SemanticTone } from "@voloux/ui/tokens";

import type { TimelineStatus } from "./timeline-status.js";

export interface TimelineItem {
  readonly id: string;
  readonly title: string;
  readonly description?: string | undefined;
  readonly timestamp?: string | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly status?: TimelineStatus | undefined;
  readonly details?: ReactNode | undefined;
  readonly defaultExpanded?: boolean | undefined;
}
