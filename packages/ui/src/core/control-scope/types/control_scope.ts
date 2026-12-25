export interface ControlScope {
  /** Counts a control that is drawn inside. Returns a function that removes it again. */
  readonly addControl: () => () => void;
}
