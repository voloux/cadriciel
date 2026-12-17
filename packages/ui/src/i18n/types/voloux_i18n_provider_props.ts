import type { ReactNode } from "react";

import type { VolouxMessages } from "./voloux_messages.js";

export interface VolouxI18nProviderProps {
  readonly locale?: string | undefined;
  readonly messages?: Partial<VolouxMessages> | undefined;
  readonly children?: ReactNode;
}
