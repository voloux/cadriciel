import type { SiteToastTrigger } from "./site-toast-trigger";

export interface SiteWorkspaceSectionProps {
  readonly onNotify: SiteToastTrigger;
  readonly onJumpToSection: (sectionId: string) => void;
}
