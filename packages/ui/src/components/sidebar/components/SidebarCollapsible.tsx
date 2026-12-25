import { useCollapsible } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";

import { FoldStyleResolver } from "../../../shared/index.js";

import type { ReactElement } from "react";

import type { SidebarCollapsibleProps } from "../types/sidebar_collapsible_props.js";

export function SidebarCollapsible(props: SidebarCollapsibleProps): ReactElement | null {
  const collapsible = useCollapsible({ open: props.open });
  if (!collapsible.isMounted) {
    return null;
  }
  return (
    <Box
      style={{
        display: "grid",
        gridTemplateRows: collapsible.isExpanded ? "1fr" : "0fr",
        opacity: collapsible.isExpanded ? 1 : 0,
        transition: collapsible.containerStyle.transition,
      }}
    >
      <Box style={FoldStyleResolver.resolveInner(collapsible.isSettled)}>{props.children}</Box>
    </Box>
  );
}
