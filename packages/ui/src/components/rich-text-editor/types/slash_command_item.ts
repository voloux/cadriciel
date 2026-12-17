import type { RichTextCommand } from "@voloux/ui/core";
import type { BootstrapIconName } from "@voloux/ui/primitives";

export interface SlashCommandItem {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly icon: BootstrapIconName;
  /** Extra search terms matched by the slash menu filter. */
  readonly keywords?: readonly string[] | undefined;
  readonly command: RichTextCommand;
}
