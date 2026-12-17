import type { SemanticTone } from "@voloux/ui/tokens";

export interface PreviewLiveToast {
  readonly id: string;
  readonly title: string;
  readonly description?: string | undefined;
  readonly tone: SemanticTone;
}
