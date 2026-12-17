export interface TagInputState {
  readonly tags: readonly string[];
  readonly controlled: boolean;
  readonly draft: string;
  readonly highlightedIndex: number | null;
  readonly feedback: string | null;
  readonly focused: boolean;
  readonly draggedIndex: number | null;
  readonly dropTargetIndex: number | null;
  readonly editingIndex: number | null;
  readonly editingText: string;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly maxTags: number | undefined;
  readonly allowDuplicates: boolean;
  readonly delimiters: readonly string[];
}
