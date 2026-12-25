import { Box } from "@voloux/ui/primitives";

import type { ReactElement } from "react";

import type { MinimumWidthProps } from "../types/minimum_width_props.js";

/**
 * Keeps the column around it at least `width` pixels wide where there is room.
 *
 * A `minWidth` on the column would push it out of a narrow container, and a plain width holds the
 * container open: flex items and `1fr` columns never get narrower than what is in them. Only the
 * upper end of a grid column asks for room without insisting on it.
 */
export function MinimumWidth({ width, gap = 0 }: MinimumWidthProps): ReactElement {
  return (
    <Box
      ariaHidden
      style={{
        display: "grid",
        gridTemplateColumns: `minmax(0, ${String(width)}px)`,
        height: 0,
        marginTop: gap === 0 ? undefined : -gap,
      }}
    >
      <Box />
    </Box>
  );
}
