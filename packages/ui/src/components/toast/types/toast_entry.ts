import type { SemanticTone } from "@voloux/ui/tokens";

export interface ToastEntry {
  readonly id: string;
  readonly title: string;
  readonly description?: string | undefined;
  readonly tone?: SemanticTone | "loading" | undefined;
  readonly durationMs?: number | undefined;
  readonly actionLabel?: string | undefined;
  readonly onAction?: (() => void) | undefined;
  readonly undoLabel?: string | undefined;
  readonly onUndo?: (() => void) | undefined;
  readonly dismissible?: boolean | undefined;
}
