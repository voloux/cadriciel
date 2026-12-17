import type { ReactNode } from "react";

import type { PartialVolouxConfig, VolouxConfig } from "@voloux/ui/config";
import type { ElectronAdapter } from "@voloux/ui/core";
import type { VolouxMessages } from "@voloux/ui/i18n";

export interface VolouxProviderProps {
  readonly config?: VolouxConfig | PartialVolouxConfig | undefined;
  readonly scheme?: "system" | "light" | "dark" | undefined;
  readonly reducedTransparency?: boolean | undefined;
  readonly injectGlobalCss?: boolean | undefined;
  readonly styleNonce?: string | undefined;
  readonly electronAdapter?: ElectronAdapter | undefined;
  readonly locale?: string | undefined;
  readonly messages?: Partial<VolouxMessages> | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
  readonly children?: ReactNode | undefined;
}
