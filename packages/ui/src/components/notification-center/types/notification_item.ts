import type { SemanticTone } from "@voloux/ui/tokens";

export interface NotificationItem {
  readonly id: string;
  readonly title: string;
  readonly description?: string | undefined;
  readonly category?: string | undefined;
  readonly timestamp: string;
  readonly read: boolean;
  readonly tone?: SemanticTone | undefined;
}
