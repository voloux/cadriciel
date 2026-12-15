import type { ReactNode } from "react";

export interface PortalPrimitiveProps {
  readonly disabled?: boolean | undefined;
  readonly containerId?: string | undefined;
  readonly visible?: boolean | undefined;
  readonly onRequestClose?: (() => void) | undefined;
  readonly children?: ReactNode | undefined;
}
