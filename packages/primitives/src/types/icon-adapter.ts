import type { ReactNode } from "react";

import type { StructuralIconName } from "./structural-icon-name.js";

export interface IconAdapter {
  readonly renderIcon: (params: {
    readonly name: StructuralIconName;
    readonly size: number;
    readonly color: string;
    readonly strokeWidth: number;
    readonly ariaLabel?: string | undefined;
    readonly testId?: string | undefined;
  }) => ReactNode;
}
