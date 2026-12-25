import { useCollapsible } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { useVolouxTokens } from "@voloux/ui/surface";

import { BorderStyleResolver, FoldStyleResolver } from "../../../shared/index.js";

import type { ReactElement } from "react";

import type { DataTableExpandedRowProps } from "../types/data_table_expanded_row_props.js";

export function DataTableExpandedRow(props: DataTableExpandedRowProps): ReactElement | null {
  const { open, animateLayout, padding, backgroundColor, borderTopColor, testId, renderContent } =
    props;
  const tokens = useVolouxTokens();
  const collapsible = useCollapsible({ open, durationMs: animateLayout ? undefined : 0 });

  if (!collapsible.isMounted) {
    return null;
  }

  return (
    <Box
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
        <Box
          style={{
            padding,
            backgroundColor,
            borderWidth: 0,
            borderStyle: "solid",
            borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
            borderTopColor,
          }}
          testId={testId}
        >
          {renderContent()}
        </Box>
      </Box>
    </Box>
  );
}
