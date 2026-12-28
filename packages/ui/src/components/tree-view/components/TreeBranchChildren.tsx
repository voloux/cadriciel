import { useCollapsible } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";

import { FoldStyleResolver } from "../../../shared/index.js";

import type { ReactElement } from "react";

import type { TreeBranchChildrenProps } from "../types/tree_branch_children_props.js";

export function TreeBranchChildren(props: TreeBranchChildrenProps): ReactElement | null {
  const { open, animateLayout, children } = props;
  const collapsible = useCollapsible({ open, durationMs: animateLayout ? undefined : 0 });

  if (!collapsible.isMounted) {
    return null;
  }

  return (
    <Box
      role="group"
      style={{
        display: "grid",
        gridTemplateRows: collapsible.isExpanded ? "1fr" : "0fr",
        opacity: collapsible.isExpanded ? 1 : 0,
        pointerEvents: collapsible.isExpanded ? undefined : "none",
        transition: animateLayout
          ? "grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
          : "none",
      }}
    >
      <Box style={FoldStyleResolver.resolveInner(collapsible.isSettled)}>
        <Box style={{ display: "flex", flexDirection: "column" }}>{children}</Box>
      </Box>
    </Box>
  );
}
