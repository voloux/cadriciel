import type { SlashCommandItem } from "./slash_command_item.js";

export interface RichTextSlashMenuState {
  readonly open: boolean;
  readonly items: readonly SlashCommandItem[];
  readonly activeIndex: number;
  /** Position key of the `/` trigger, used to remember dismissals. */
  readonly key: string | null;
  readonly query: string;
}
