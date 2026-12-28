import { Box, TextPrimitive } from "@voloux/ui/primitives";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

/**
 * Reserves the bold width of a label with an invisible aria-hidden ghost copy stacked in the same
 * grid cell so switching between regular and bold font weights on active/selected states causes
 * zero horizontal layout jitter. With `reserveLabel` the copy shows that text instead, which keeps
 * the parts around a changing value where they are.
 */
export function NoJitterLabel(props: {
  readonly label: ReactNode;
  readonly active: boolean;
  readonly reserveWeight: PrimitiveStyle["fontWeight"];
  /**
   * The widest text that the label changes to, for labels that show a value. The widest one of
   * several lines counts.
   */
  readonly reserveLabel?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly preventWeightShift?: boolean | undefined;
  /** Lets the label shrink with its container: it takes up to this many lines, then an ellipsis. */
  readonly numberOfLines?: number | undefined;
}): ReactElement {
  const { label, active, reserveWeight, reserveLabel, style, numberOfLines } = props;
  const { preventWeightShift = true } = props;

  if (!preventWeightShift || typeof label !== "string") {
    return (
      <TextPrimitive as="span" numberOfLines={numberOfLines} style={style}>
        {label}
      </TextPrimitive>
    );
  }

  return (
    <Box
      as="span"
      style={{
        display: "inline-grid",
        alignItems: "center",
        justifyItems: "center",
        ...(numberOfLines !== undefined
          ? // `0%` lets the label shrink, but counts as its longest word for the size it asks for.
            { gridTemplateColumns: "minmax(0%, max-content)", minWidth: 0, maxWidth: "100%" }
          : {}),
      }}
    >
      <TextPrimitive
        as="span"
        numberOfLines={numberOfLines}
        style={{
          ...style,
          gridColumn: "1",
          gridRow: "1",
          maxWidth: "100%",
          fontWeight: active ? reserveWeight : style?.fontWeight,
        }}
      >
        {label}
      </TextPrimitive>
      {/* Cut off itself, this box would not count for the size that the label asks for. */}
      <Box ariaHidden as="span" style={{ gridColumn: "1", gridRow: "1" }}>
        <Box
          as="span"
          style={{
            ...style,
            display: "block",
            fontWeight: reserveWeight,
            whiteSpace: reserveLabel === undefined ? style?.whiteSpace : "pre-line",
            // The label itself may break anywhere, so on its own it would ask for a single letter.
            overflowWrap: "normal",
            visibility: "hidden",
            height: 0,
            overflow: "hidden",
            pointerEvents: "none",
            userSelect: "none",
          }}
        >
          {reserveLabel ?? label}
        </Box>
      </Box>
    </Box>
  );
}
