import type { SlashCommandItem } from "../types/slash-command-item.js";

export const defaultSlashCommands: readonly SlashCommandItem[] = [
  { id: "heading", label: "Heading", description: "Insert a section heading", format: "heading" },
  { id: "list", label: "Bullet list", description: "Start a bulleted list item", format: "list" },
  { id: "bold", label: "Bold", description: "Insert bold emphasis", format: "bold" },
  { id: "italic", label: "Italic", description: "Insert italic emphasis", format: "italic" },
  { id: "code", label: "Inline code", description: "Insert monospace code span", format: "code" },
];
