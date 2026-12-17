import type { HarnessElementNode } from "./harness_element_node.js";

export interface HarnessRootNode {
  readonly querySelector: (selector: string) => HarnessElementNode | null;
  readonly querySelectorAll: (
    selector: string,
  ) => ArrayLike<HarnessElementNode> & Iterable<HarnessElementNode>;
}
