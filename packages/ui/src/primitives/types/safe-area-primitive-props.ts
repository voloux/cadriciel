import type { ReactNode } from "react";

import type { PrimitiveStyle } from "./primitive-style.js";

export interface SafeAreaPrimitiveProps {
  readonly edges?: ReadonlyArray<"top" | "right" | "bottom" | "left"> | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly testId?: string | undefined;
  readonly children?: ReactNode | undefined;
}
