import type { SiteToastTrigger } from "../../../types/site_toast_trigger.ts";

export interface SiteOperationsSectionProps {
  readonly onNotify: SiteToastTrigger;
  readonly onInspectItem: (title: string, details: string) => void;
}
