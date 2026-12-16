import type { SiteToastTrigger } from "./site-toast-trigger";

export interface SiteHeroSectionProps {
  readonly onNotify: SiteToastTrigger;
  readonly onOpenCommandPalette: () => void;
  readonly onJumpToSection: (sectionId: string) => void;
}
