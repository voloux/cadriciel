import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AccordionItem } from "./accordion_item.js";

export interface AccordionProps {
  readonly items: readonly AccordionItem[];
  readonly multiple?: boolean | undefined;
  readonly collapsible?: boolean | undefined;
  readonly defaultOpenIds?: readonly string[] | undefined;
  readonly openIds?: readonly string[] | undefined;
  readonly onOpenChange?: ((nextOpenIds: readonly string[]) => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
