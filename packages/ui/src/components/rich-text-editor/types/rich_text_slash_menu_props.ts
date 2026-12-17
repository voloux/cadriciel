import type { RichTextSlashMenuState } from "./rich_text_slash_menu_state.js";
import type { SlashCommandItem } from "./slash_command_item.js";

export interface RichTextSlashMenuProps {
  readonly menu: RichTextSlashMenuState;
  readonly menuId: string;
  readonly reducedMotion: boolean;
  readonly onSelect: (item: SlashCommandItem) => void;
  readonly onHighlight: (index: number) => void;
  readonly testId?: string | undefined;
}
