import type { ReactNode } from "react";

import type { SemanticTone } from "@voloux/tokens";

export interface FloatingActionButtonAction {
  readonly id: string;
  readonly label: string;
  readonly icon: ReactNode;
  readonly onPress: () => void;
  readonly disabled?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
}
