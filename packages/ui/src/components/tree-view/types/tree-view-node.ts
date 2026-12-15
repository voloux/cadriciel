import type { ReactNode } from "react";

import type { TreeNodeInput } from "@voloux/core";

export interface TreeViewNode extends TreeNodeInput {
  readonly id: string;
  readonly label: string;
  readonly icon?: ReactNode | undefined;
  readonly disabled?: boolean | undefined;
  readonly children?: readonly TreeViewNode[] | undefined;
}
