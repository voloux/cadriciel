import { useCollapsible } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";

import { FoldStyleResolver } from "../../../shared/index.js";

import type { ReactElement } from "react";

import type { AccordionItemPanelProps } from "../types/accordion_item_panel_props.js";

export function AccordionItemPanel(props: AccordionItemPanelProps): ReactElement | null {
  const {
    open,
    animateLayout,
    headerId,
    panelId,
    testId,
    paddingInline,
    paddingTop,
    paddingBottom,
    fontFamily,
    fontSize,
    lineHeight,
    color,
    children,
  } = props;

  const collapsible = useCollapsible({ open, durationMs: animateLayout ? undefined : 0 });

  if (!collapsible.isMounted) {
    return null;
  }

  return (
    <Box
      ariaLabelledBy={headerId}
      id={panelId}
      role="region"
      style={{
        display: "grid",
        gridTemplateRows: collapsible.isExpanded ? "1fr" : "0fr",
        opacity: collapsible.isExpanded ? 1 : 0,
        pointerEvents: collapsible.isExpanded ? undefined : "none",
        transition: animateLayout
          ? "grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
          : "none",
      }}
      testId={testId}
    >
      <Box style={FoldStyleResolver.resolveInner(collapsible.isSettled)}>
        <Box
          style={{
            paddingInline,
            paddingTop,
            paddingBottom,
            fontFamily,
            fontSize,
            lineHeight: `${String(lineHeight)}px`,
            color,
            boxSizing: "border-box",
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
}
