import type { TreeViewNode } from "./tree_view_node.js";

export interface TreeViewModelOptions {
  readonly nodes: readonly TreeViewNode[];
  readonly selectedIds?: readonly string[] | undefined;
  readonly defaultSelectedIds?: readonly string[] | undefined;
  readonly selectable?: boolean | undefined;
  readonly multiple?: boolean | undefined;
  readonly expandedIds?: readonly string[] | undefined;
  readonly defaultExpandedIds?: readonly string[] | undefined;
}
