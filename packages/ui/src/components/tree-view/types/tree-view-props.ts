import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { TreeViewNode } from "./tree-view-node.js";

export interface TreeViewProps {
  readonly nodes: readonly TreeViewNode[];
  readonly selectedIds?: readonly string[] | undefined;
  readonly onSelect?: ((nextSelectedIds: readonly string[], nodeId: string) => void) | undefined;
  readonly selectable?: boolean | undefined;
  readonly multiple?: boolean | undefined;
  readonly defaultExpandedIds?: readonly string[] | undefined;
  readonly showIndentGuides?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
