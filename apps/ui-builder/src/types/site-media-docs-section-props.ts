import type { SiteToastTrigger } from "./site-toast-trigger";

export interface SiteMediaDocsSectionProps {
  readonly onNotify: SiteToastTrigger;
  readonly onOpenLightbox: (initialIndex: number) => void;
}
