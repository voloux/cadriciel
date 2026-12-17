import type { ReactNode } from "react";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { SafeAreaEdge } from "./safe_area_edge.js";

export interface SafeAreaPrimitiveProps {
  readonly edges?: readonly SafeAreaEdge[] | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly testId?: string | undefined;
  readonly children?: ReactNode | undefined;
}
