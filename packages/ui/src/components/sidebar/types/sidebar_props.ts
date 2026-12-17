import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { SidebarSection } from "./sidebar_section.js";

export interface SidebarProps {
  readonly sections: readonly SidebarSection[];
  readonly activeId?: string | undefined;
  readonly onSelect?: ((id: string) => void) | undefined;
  readonly collapsed?: boolean | undefined;
  readonly defaultCollapsed?: boolean | undefined;
  readonly onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
  readonly width?: number | undefined;
  readonly collapsedWidth?: number | undefined;
  readonly resizable?: boolean | undefined;
  readonly minWidth?: number | undefined;
  readonly maxWidth?: number | undefined;
  readonly onWidthChange?: ((width: number) => void) | undefined;
  readonly header?: ReactNode | undefined;
  readonly footer?: ReactNode | undefined;
  readonly showCollapseToggle?: boolean | undefined;
  readonly collapseLabel?: string | undefined;
  readonly expandLabel?: string | undefined;
  readonly desktopDragRegion?: "drag" | "no-drag" | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
