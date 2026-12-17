import type { SiteToastTrigger } from "../../../types/site_toast_trigger.ts";

export interface SiteWorkspaceSectionProps {
  readonly onNotify: SiteToastTrigger;
  readonly onJumpToSection: (sectionId: string) => void;
}
