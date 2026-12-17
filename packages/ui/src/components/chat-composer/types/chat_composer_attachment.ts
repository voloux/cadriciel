export interface ChatComposerAttachment {
  readonly id: string;
  readonly name: string;
  readonly sizeLabel?: string | undefined;
  readonly kind?: "image" | "file" | "audio" | undefined;
}
