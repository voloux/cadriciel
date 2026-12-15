export interface ChatComposerSuggestion {
  readonly id: string;
  readonly label: string;
  readonly description?: string | undefined;
  readonly trigger: "@" | "/";
}
