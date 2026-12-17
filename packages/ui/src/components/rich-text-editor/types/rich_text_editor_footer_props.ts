import type { RichTextStats } from "@voloux/ui/core";

export interface RichTextEditorFooterProps {
  readonly stats: RichTextStats;
  readonly maxLength?: number | undefined;
  readonly showCount: boolean;
  readonly countId: string;
  readonly testId?: string | undefined;
}
