import { Box } from "@voloux/ui/primitives";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay/index.js";

import type { ReactElement } from "react";

import type { StaggeredActionRowProps } from "../types/staggered_action_row_props.js";

export function StaggeredActionRow(props: StaggeredActionRowProps): ReactElement {
  const staggerDelay = useStaggerDelay(props.index, {
    stepMs: 28,
    maxMs: 220,
    durationScale: props.durationScale,
    reducedMotion: props.reducedMotion,
  });

  return (
    <Box
      style={{
        animation: props.reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
        animationDelay: staggerDelay,
        animationFillMode: staggerDelay !== undefined ? "both" : undefined,
      }}
    >
      {props.children}
    </Box>
  );
}
