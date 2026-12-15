import type { ReactNode } from "react";

import type { PartialVolouxConfig, VolouxConfig } from "@voloux/ui/config";

export interface VolouxProviderProps {
  readonly config?: VolouxConfig | PartialVolouxConfig | undefined;
  readonly scheme?: "system" | "light" | "dark" | undefined;
  readonly reducedTransparency?: boolean | undefined;
  readonly injectGlobalCss?: boolean | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
  readonly children?: ReactNode | undefined;
}
