/** The parts of a `pointerdown` or `click` event that tell whom a press belongs to. */
export interface ContentPressEvent {
  readonly clientX?: number | undefined;
  readonly clientY?: number | undefined;
  readonly currentTarget?: unknown;
  /** How often the mouse has clicked. A click of the keyboard or of a screen reader counts 0. */
  readonly detail?: number | undefined;
  readonly nativeEvent?: unknown;
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
}
