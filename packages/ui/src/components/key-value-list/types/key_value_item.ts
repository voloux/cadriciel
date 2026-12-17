import type { ReactNode } from "react";

import type { SemanticTone } from "@voloux/ui/tokens";

export interface KeyValueItem {
  readonly key: string;
  readonly label: string;
  readonly value: ReactNode;
  readonly copyValue?: string | undefined;
  readonly copyable?: boolean | undefined;
  readonly badge?: string | undefined;
  readonly badgeTone?: SemanticTone | undefined;
}
