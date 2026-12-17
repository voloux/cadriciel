import type { SemanticTone } from "@voloux/ui/tokens";

export interface KanbanCard {
  readonly id: string;
  readonly title: string;
  readonly description?: string | undefined;
  readonly tag?: string | undefined;
  readonly tone?: SemanticTone | undefined;
}
