import type { SiteToastTrigger } from "../../../types/site_toast_trigger.ts";

export interface SiteHeroSectionProps {
  readonly onNotify: SiteToastTrigger;
  readonly onOpenCommandPalette: () => void;
  readonly onJumpToSection: (sectionId: string) => void;
}
