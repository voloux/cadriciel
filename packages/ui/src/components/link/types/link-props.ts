import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SemanticTone } from "@voloux/tokens";

import type { LinkUnderline } from "./link-underline.js";

export interface LinkProps {
  readonly href?: string | undefined;
  readonly external?: boolean | undefined;
  readonly underline?: LinkUnderline | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly disabled?: boolean | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaCurrent?: boolean | "page" | "step" | "location" | "date" | "time" | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
