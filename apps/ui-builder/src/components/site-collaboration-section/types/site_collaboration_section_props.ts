import type { SiteToastTrigger } from "../../../types/site_toast_trigger.ts";

export interface SiteCollaborationSectionProps {
  readonly onNotify: SiteToastTrigger;
  readonly onOpenLightbox: (initialIndex: number) => void;
  readonly onInspectItem: (title: string, details: string) => void;
}
