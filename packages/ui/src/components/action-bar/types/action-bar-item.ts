import type { ReactNode } from "react";

import type { SemanticTone } from "@voloux/ui/tokens";

export interface ActionBarItem {
  readonly id: string;
  readonly label: string;
  readonly icon?: ReactNode | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly disabled?: boolean | undefined;
  readonly onPress: () => void;
}
