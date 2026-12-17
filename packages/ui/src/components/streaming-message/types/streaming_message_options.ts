export interface StreamingMessageOptions {
  readonly content: string;
  readonly streaming: boolean;
  readonly defaultReasoningExpanded: boolean;
  readonly flushSize: number;
  readonly reducedMotion: boolean;
}
