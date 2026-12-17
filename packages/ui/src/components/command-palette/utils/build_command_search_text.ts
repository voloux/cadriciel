import type { CommandPaletteItem } from "../types/command_palette_item.js";

export function buildCommandSearchText(item: CommandPaletteItem): string {
  const parts: string[] = [item.label];
  if (item.description !== undefined && item.description.length > 0) {
    parts.push(item.description);
  }
  if (item.group !== undefined && item.group.length > 0) {
    parts.push(item.group);
  }
  if (item.keywords !== undefined && item.keywords.length > 0) {
    parts.push(item.keywords.join(" "));
  }
  return parts.join(" ");
}
