import { Icon, TextPrimitive, VectorCanvas } from "@voloux/ui/primitives";

import type { ReactElement } from "react";

import type { StepperBadgeGraphicProps } from "../types/stepper_badge_graphic_props.js";

export function StepperBadgeGraphic(props: StepperBadgeGraphicProps): ReactElement {
  const { status, index, fontFamily, fontSize, fontWeight, checkStrokeColor, isMotionReduced } =
    props;

  if (status === "completed") {
    return (
      <VectorCanvas
        ariaHidden
        height={14}
        paths={[
          {
            d: "M4 12.5 L9.5 18 L20 6.5",
            fill: "none",
            stroke: checkStrokeColor,
            strokeWidth: 2.75,
            strokeLinecap: "round",
            strokeLinejoin: "round",
            strokeDasharray: 32,
            strokeDashoffset: isMotionReduced ? 0 : undefined,
            animation: isMotionReduced
              ? undefined
              : "vx-check-draw var(--vx-motion-duration-base) var(--vx-motion-ease-enter) forwards",
          },
        ]}
        viewBox="0 0 24 24"
        width={14}
      />
    );
  }
  if (status === "error") {
    return <Icon name="exclamation-circle" size={14} />;
  }
  return (
    <TextPrimitive
      as="span"
      style={{ fontFamily, fontSize, fontWeight, fontVariantNumeric: "tabular-nums" }}
    >
      {String(index + 1)}
    </TextPrimitive>
  );
}
