import type { ReactNode } from "react";

import type { VolouxContextValue } from "@voloux/ui/surface";

export interface PortalContextsProps {
  /** The theme of the page, `null` outside of a provider. */
  readonly context: VolouxContextValue | null;
  readonly children?: ReactNode | undefined;
}
