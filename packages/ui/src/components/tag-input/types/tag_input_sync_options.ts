export interface TagInputSyncOptions {
  readonly controlled: boolean;
  readonly tags?: readonly string[] | undefined;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly maxTags?: number | undefined;
  readonly allowDuplicates: boolean;
  readonly delimiters: readonly string[];
  readonly onChange?: ((tags: readonly string[]) => void) | undefined;
}
