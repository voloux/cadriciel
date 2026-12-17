import type { ChatComposerSuggestion } from "./chat_composer_suggestion.js";

export interface ChatComposerState {
  readonly currentValue: string;
  readonly isRecording: boolean;
  readonly disabled: boolean;
  readonly streaming: boolean;
  readonly computedRows: number;
  readonly visibleSuggestions: readonly ChatComposerSuggestion[];
  readonly displaySuggestions: readonly ChatComposerSuggestion[];
  readonly safeHighlightIndex: number;
  readonly hasOpenSuggestions: boolean;
  readonly inputFocused: boolean;
  readonly dragOverFiles: boolean;
  readonly draggingAttachmentIdx: number | null;
  readonly dropAttachmentIdx: number | null;
  readonly voiceHoldActive: boolean;
  readonly voiceSlideOffset: number;
  readonly canSend: boolean;
  readonly canReorderAttachments: boolean;
  readonly reducedMotion: boolean;
  readonly isRtl: boolean;
}
