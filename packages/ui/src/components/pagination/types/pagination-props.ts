import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface PaginationProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly page: number;
  readonly totalPages: number;
  readonly onPageChange?: ((page: number) => void) | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly siblingCount?: number | undefined;
  readonly boundaryCount?: number | undefined;
  readonly compact?: boolean | undefined;
  readonly showJumpInput?: boolean | undefined;
  readonly pageSize?: number | undefined;
  readonly pageSizeOptions?: readonly number[] | undefined;
  readonly onPageSizeChange?: ((pageSize: number) => void) | undefined;
  readonly ariaCurrent?: "page" | "step" | "location" | "date" | "time" | boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
