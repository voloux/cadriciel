/** Imperative focus control the editor component uses to return focus after toolbar actions. */
export interface RichTextInputHandle {
  readonly focus: () => void;
  readonly blur: () => void;
}
