import type { ReactNode, Ref } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";

export interface MeasuredViewProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly measureKey?: string | number | boolean | undefined;
  readonly onMeasure?: ((rect: BoundingRect) => void) | undefined;
  readonly children?: ReactNode | undefined;
}
