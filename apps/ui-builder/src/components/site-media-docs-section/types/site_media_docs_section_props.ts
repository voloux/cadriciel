import type { SiteToastTrigger } from "../../../types/site_toast_trigger.ts";

export interface SiteMediaDocsSectionProps {
  readonly onNotify: SiteToastTrigger;
  readonly onOpenLightbox: (initialIndex: number) => void;
}
