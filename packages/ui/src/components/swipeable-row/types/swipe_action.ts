import type { ReactNode } from "react";

import type { SemanticTone } from "@voloux/ui/tokens";

export interface SwipeAction {
  readonly id: string;
  readonly label: string;
  readonly tone?: SemanticTone | undefined;
  readonly icon?: ReactNode | undefined;
  readonly onAction: () => void;
}
