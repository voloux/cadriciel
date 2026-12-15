import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface TagInputProps {
  readonly tags?: readonly string[] | undefined;
  readonly defaultTags?: readonly string[] | undefined;
  readonly onChange?: ((tags: readonly string[]) => void) | undefined;
  readonly maxTags?: number | undefined;
  readonly delimiters?: readonly string[] | undefined;
  readonly allowDuplicates?: boolean | undefined;
  readonly reorderable?: boolean | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
