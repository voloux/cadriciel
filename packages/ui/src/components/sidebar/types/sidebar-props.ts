import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SemanticTone } from "@voloux/tokens";

import type { SidebarSection } from "./sidebar-section.js";

export interface SidebarProps {
  readonly sections: readonly SidebarSection[];
  readonly activeId?: string | undefined;
  readonly onSelect?: ((id: string) => void) | undefined;
  readonly collapsed?: boolean | undefined;
  readonly defaultCollapsed?: boolean | undefined;
  readonly onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
  readonly width?: number | undefined;
  readonly collapsedWidth?: number | undefined;
  readonly header?: ReactNode | undefined;
  readonly footer?: ReactNode | undefined;
  readonly showCollapseToggle?: boolean | undefined;
  readonly collapseLabel?: string | undefined;
  readonly expandLabel?: string | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
