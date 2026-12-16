import type { SiteToastTrigger } from "./site-toast-trigger";

export interface SiteCollaborationSectionProps {
  readonly onNotify: SiteToastTrigger;
  readonly onOpenLightbox: (initialIndex: number) => void;
  readonly onInspectItem: (title: string, details: string) => void;
}
