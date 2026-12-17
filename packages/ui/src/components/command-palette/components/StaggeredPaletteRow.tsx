import { Box } from "@voloux/ui/primitives";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay/index.js";

import type { ReactElement } from "react";

import type { StaggeredPaletteRowProps } from "../types/staggered_palette_row_props.js";

export function StaggeredPaletteRow(props: StaggeredPaletteRowProps): ReactElement {
  const staggerDelay = useStaggerDelay(props.index, {
    stepMs: 24,
    maxMs: 180,
    durationScale: props.durationScale,
    reducedMotion: props.reducedMotion,
  });

  return (
    <Box
      style={{
        animation: props.reducedMotion
          ? undefined
          : "vx-fade-in var(--vx-motion-duration-fast) var(--vx-motion-ease-enter)",
        animationDelay: staggerDelay,
        animationFillMode: staggerDelay !== undefined ? "both" : undefined,
      }}
    >
      {props.children}
    </Box>
  );
}
