import type { BootstrapIconName } from "@voloux/ui/primitives";

export interface MarkdownShortcutSpec {
  readonly id: string;
  readonly label: string;
  readonly icon: BootstrapIconName;
  readonly snippet: string;
  readonly blockLevel: boolean;
}
