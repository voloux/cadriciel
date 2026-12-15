import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ChatComposerAttachment } from "./chat-composer-attachment.js";
import type { ChatComposerSuggestion } from "./chat-composer-suggestion.js";

export interface ChatComposerProps {
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly streaming?: boolean | undefined;
  readonly attachments?: readonly ChatComposerAttachment[] | undefined;
  readonly mentions?: readonly ChatComposerSuggestion[] | undefined;
  readonly commands?: readonly ChatComposerSuggestion[] | undefined;
  readonly enableVoiceNote?: boolean | undefined;
  readonly recording?: boolean | undefined;
  readonly defaultRecording?: boolean | undefined;
  readonly maxRows?: number | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onSend?: ((value: string) => void) | undefined;
  readonly onStop?: (() => void) | undefined;
  readonly onRemoveAttachment?: ((attachmentId: string) => void) | undefined;
  readonly onFilesAdded?: ((files: readonly File[]) => void) | undefined;
  readonly onReorderAttachments?: ((ids: readonly string[]) => void) | undefined;
  readonly onSelectSuggestion?: ((suggestion: ChatComposerSuggestion) => void) | undefined;
  readonly onRecordingChange?: ((recording: boolean) => void) | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
