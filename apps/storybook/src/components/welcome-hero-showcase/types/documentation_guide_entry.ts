import type { BootstrapIconName } from "@voloux/ui";

export interface DocumentationGuideEntry {
  readonly title: string;
  readonly badge: string;
  readonly description: string;
  readonly icon: BootstrapIconName;
  readonly storyId: string;
}
