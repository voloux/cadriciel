import type { ChatComposerSuggestion } from "../types/chat-composer-suggestion.js";

export function resolveComposerSuggestions(options: {
  readonly text: string;
  readonly mentions: readonly ChatComposerSuggestion[];
  readonly commands: readonly ChatComposerSuggestion[];
}): readonly ChatComposerSuggestion[] {
  const { text, mentions, commands } = options;
  const trimmedEnd = text;
  const lastTokenMatch = /(?:^|\s)([@/])([\w-]*)$/.exec(trimmedEnd);
  if (lastTokenMatch === null) {
    return [];
  }
  const trigger = lastTokenMatch[1];
  const query = (lastTokenMatch[2] ?? "").toLowerCase();
  const source = trigger === "@" ? mentions : commands;
  return source.filter((item) => {
    if (query.length === 0) {
      return true;
    }
    return item.label.toLowerCase().includes(query);
  });
}
