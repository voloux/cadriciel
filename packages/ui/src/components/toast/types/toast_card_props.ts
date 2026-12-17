import type { ToastItem } from "@voloux/ui/core";

import type { ToastEntry } from "./toast_entry.js";

export interface ToastCardProps {
  readonly item: ToastItem;
  readonly entry: ToastEntry | undefined;
  readonly stackIndex?: number | undefined;
  readonly stacked?: boolean | undefined;
  readonly isTopPosition: boolean;
  readonly isDismissible: boolean;
  readonly actionLabel: string | undefined;
  readonly undoLabel?: string | undefined;
  readonly paused: boolean;
  readonly reducedMotion: boolean;
  readonly isRtl: boolean;
  readonly useGpuCountdown: boolean;
  readonly remainingPercent: number;
  readonly focusRingShadow: string;
  readonly toastAnimation: string | undefined;
  readonly testId: string | undefined;
  readonly onDismiss: (id: string) => void;
  readonly onActionPress: (id: string, entry: ToastEntry | undefined) => void;
  readonly onUndoPress?: ((id: string, entry: ToastEntry | undefined) => void) | undefined;
  readonly onPauseChange: (holding: boolean) => void;
  readonly onFocusWithinChange: (id: string, focused: boolean) => void;
}
