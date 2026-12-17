import type { TreeNodeInput } from "./tree_node_input.js";

export interface TreeOptions {
  readonly nodes: readonly TreeNodeInput[];
  readonly initialExpandedIds?: readonly string[] | undefined;
  readonly initialActiveId?: string | undefined;
}
