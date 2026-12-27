import { useMemo, useRef } from "react";

import { composeRefs } from "@voloux/ui/core";
import { Box } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxContext, useVolouxTokens } from "@voloux/ui/surface";

import { ScrollReachStyleResolver } from "../../../styles/scroll_reach_style_resolver.js";
import { useScrollTabStop } from "../hooks/use_scroll_tab_stop.js";

import type { ReactElement } from "react";

import type { PanelContentProps } from "../types/panel_content_props.js";

/** The part of a dialog that scrolls when the window has less room than the dialog needs. */
export function PanelContent(props: PanelContentProps): ReactElement {
  const { ariaLabelledBy, children, gap, hasFooter, hasHeader, panelStyle, ref, ...handlers } =
    props;
  const { direction } = useVolouxContext();
  const { focusRing } = useVolouxConfig().interaction;
  const tokens = useVolouxTokens();
  const boxRef = useRef<unknown>(null);
  const isTabStop = useScrollTabStop(boxRef);
  const assignRef = useMemo(() => composeRefs<unknown>(ref, boxRef), [ref]);
  // The panel cuts off its corners, and with them those of a square focus ring.
  const topRadius = hasHeader ? 0 : "inherit";
  const bottomRadius = hasFooter ? 0 : "inherit";

  return (
    <Box
      {...handlers}
      ariaLabelledBy={isTabStop ? ariaLabelledBy : undefined}
      focusRing="inside"
      ref={assignRef}
      role={isTabStop ? "group" : undefined}
      style={{
        display: "flex",
        flexDirection: "column",
        gap,
        flex: 1,
        minHeight: 0,
        overflowY: "auto",
        borderTopLeftRadius: topRadius,
        borderTopRightRadius: topRadius,
        borderBottomLeftRadius: bottomRadius,
        borderBottomRightRadius: bottomRadius,
        ...ScrollReachStyleResolver.resolve({
          panelStyle,
          hasHeader,
          hasFooter,
          // Leaves a gap between a header or footer and the text that scrolls.
          reach: Math.max(tokens.spacing["2"] ?? 8, focusRing.width + focusRing.offset),
          direction,
        }),
      }}
      tabIndex={isTabStop ? 0 : undefined}
    >
      {children}
    </Box>
  );
}
