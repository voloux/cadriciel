import { useMemo } from "react";

import { WebStyleNormalizer } from "@voloux/ui/core";

import { SafeAreaPrimitiveController } from "../controllers/safe_area_primitive_controller.js";

import type { CSSProperties, ReactElement } from "react";

import type { SafeAreaPrimitiveProps } from "../types/safe_area_primitive_props.js";

export function SafeAreaPrimitive(props: SafeAreaPrimitiveProps): ReactElement {
  const computedStyle: CSSProperties = useMemo(
    () =>
      WebStyleNormalizer.normalize(
        SafeAreaPrimitiveController.resolveWebStyle(props.edges, props.style),
      ),
    [props.edges, props.style],
  );

  return (
    <div data-testid={props.testId} style={computedStyle}>
      {props.children}
    </div>
  );
}
