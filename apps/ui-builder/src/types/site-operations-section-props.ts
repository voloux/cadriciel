import type { SiteToastTrigger } from "./site-toast-trigger";

export interface SiteOperationsSectionProps {
  readonly onNotify: SiteToastTrigger;
  readonly onInspectItem: (title: string, details: string) => void;
}
