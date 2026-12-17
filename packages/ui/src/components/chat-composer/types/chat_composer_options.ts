import type { ChatComposerAttachment } from "./chat_composer_attachment.js";
import type { ChatComposerSuggestion } from "./chat_composer_suggestion.js";

export interface ChatComposerOptions {
  readonly value?: string | undefined;
  readonly defaultValue: string;
  readonly disabled: boolean;
  readonly streaming: boolean;
  readonly attachments: readonly ChatComposerAttachment[];
  readonly mentions: readonly ChatComposerSuggestion[];
  readonly commands: readonly ChatComposerSuggestion[];
  readonly recording?: boolean | undefined;
  readonly defaultRecording: boolean;
  readonly maxRows: number;
  readonly canReorderAttachments: boolean;
  readonly reducedMotion: boolean;
  readonly isRtl: boolean;
}
