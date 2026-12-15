import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { BreadcrumbItem } from "./breadcrumb-item.js";

export interface BreadcrumbsProps {
  readonly items: readonly BreadcrumbItem[];
  readonly maxItems?: number | undefined;
  readonly itemsBeforeCollapse?: number | undefined;
  readonly itemsAfterCollapse?: number | undefined;
  readonly separator?: ReactNode | undefined;
  readonly dir?: "ltr" | "rtl" | undefined;
  readonly ariaLabel?: string | undefined;
  readonly collapseLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
