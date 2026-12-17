import type { BootstrapIconName } from "@voloux/ui";

export interface DomainDirectoryEntry {
  readonly name: string;
  readonly count: number;
  readonly icon: BootstrapIconName;
  readonly flagships: string;
  readonly storyId: string;
}
