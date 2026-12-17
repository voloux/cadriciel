import { Box, TextPrimitive } from "@voloux/ui/primitives";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

/**
 * Reserves the bold width of a label with an invisible aria-hidden ghost copy stacked in the same
 * grid cell so switching between regular and bold font weights on active/selected states causes
 * zero horizontal layout jitter.
 */
export function NoJitterLabel(props: {
  readonly label: ReactNode;
  readonly active: boolean;
  readonly reserveWeight: PrimitiveStyle["fontWeight"];
  readonly style?: PrimitiveStyle | undefined;
  readonly preventWeightShift?: boolean | undefined;
}): ReactElement {
  const { label, active, reserveWeight, style, preventWeightShift = true } = props;

  if (!preventWeightShift || typeof label !== "string") {
    return (
      <TextPrimitive as="span" style={style}>
        {label}
      </TextPrimitive>
    );
  }

  return (
    <Box as="span" style={{ display: "inline-grid", alignItems: "center", justifyItems: "center" }}>
      <TextPrimitive
        as="span"
        style={{
          ...style,
          gridColumn: "1",
          gridRow: "1",
          fontWeight: active ? reserveWeight : style?.fontWeight,
        }}
      >
        {label}
      </TextPrimitive>
      <Box
        ariaHidden
        as="span"
        style={{
          ...style,
          gridColumn: "1",
          gridRow: "1",
          fontWeight: reserveWeight,
          visibility: "hidden",
          height: 0,
          overflow: "hidden",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {label}
      </Box>
    </Box>
  );
}
