import type { BootstrapIconName } from "@voloux/ui/primitives";

export interface MarkdownShortcutSpec {
  readonly id: string;
  readonly label: string;
  readonly icon: BootstrapIconName;
  /** The keys that do the same as the button. */
  readonly keys?: string | undefined;
  /** The characters around a marked text, or at the start of a marked line. */
  readonly marker: string;
  /** What gets the marks where there is no text yet. */
  readonly placeholder: string;
  /**
   * Finds the start of a line, for shortcuts that mark whole lines: first what stays in front of
   * the marker, and then the marks that it takes the place of.
   */
  readonly lineStart?: RegExp | undefined;
}
