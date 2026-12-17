import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TreeViewNode } from "./tree_view_node.js";

export interface TreeViewProps {
  readonly nodes: readonly TreeViewNode[];
  readonly selectedIds?: readonly string[] | undefined;
  readonly defaultSelectedIds?: readonly string[] | undefined;
  readonly onSelect?: ((nextSelectedIds: readonly string[], nodeId: string) => void) | undefined;
  readonly selectable?: boolean | undefined;
  readonly multiple?: boolean | undefined;
  readonly expandedIds?: readonly string[] | undefined;
  readonly defaultExpandedIds?: readonly string[] | undefined;
  readonly onExpandedChange?: ((nextExpandedIds: readonly string[]) => void) | undefined;
  readonly onLoadChildren?: ((node: TreeViewNode) => Promise<readonly TreeViewNode[]>) | undefined;
  readonly showIndentGuides?: boolean | undefined;
  readonly draggable?: boolean | undefined;
  readonly onMoveNode?:
    | ((move: {
        readonly nodeId: string;
        readonly targetId: string;
        readonly position: "before" | "inside" | "after";
      }) => void)
    | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
