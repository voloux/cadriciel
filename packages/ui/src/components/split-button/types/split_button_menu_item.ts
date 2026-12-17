import type { ReactNode } from "react";

import type { SemanticTone } from "@voloux/ui/tokens";

export interface SplitButtonMenuItem {
  readonly id: string;
  readonly label: string;
  readonly icon?: ReactNode | undefined;
  readonly disabled?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
}
