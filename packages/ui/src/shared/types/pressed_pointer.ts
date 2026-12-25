/** The parts of a `pointerdown` event that tell which pointer is down and where. */
export interface PressedPointer {
  /** `undefined` stands for whichever pointer moves or is released next. */
  readonly pointerId?: number | undefined;
  readonly clientX?: number | undefined;
  readonly clientY?: number | undefined;
}
