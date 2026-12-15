import { useMemo } from "react";

import type { CSSProperties, ReactElement } from "react";

import type { SafeAreaPrimitiveProps } from "../types/safe-area-primitive-props.js";

const DEFAULT_EDGES: ReadonlyArray<"top" | "right" | "bottom" | "left"> = [
  "top",
  "right",
  "bottom",
  "left",
];

export function SafeAreaPrimitive(props: SafeAreaPrimitiveProps): ReactElement {
  const edges = props.edges ?? DEFAULT_EDGES;

  const computedStyle: CSSProperties = useMemo(() => {
    const safeStyle: CSSProperties = {};
    for (const edge of edges) {
      if (edge === "top") {
        safeStyle.paddingTop = "env(safe-area-inset-top, 0px)";
      } else if (edge === "right") {
        safeStyle.paddingRight = "env(safe-area-inset-right, 0px)";
      } else if (edge === "bottom") {
        safeStyle.paddingBottom = "env(safe-area-inset-bottom, 0px)";
      } else {
        safeStyle.paddingLeft = "env(safe-area-inset-left, 0px)";
      }
    }
    if (props.style !== undefined) {
      return { ...safeStyle, ...props.style };
    }
    return safeStyle;
  }, [edges, props.style]);

  return (
    <div data-testid={props.testId} style={computedStyle}>
      {props.children}
    </div>
  );
}
