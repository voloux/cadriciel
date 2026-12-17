import type { BootstrapIconName } from "@voloux/ui";

export interface LabLaunchEntry {
  readonly title: string;
  readonly badge: string;
  readonly description: string;
  readonly icon: BootstrapIconName;
  readonly storyId: string;
}
