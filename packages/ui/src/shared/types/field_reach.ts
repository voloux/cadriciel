/** How far a text field reaches into the padding of its frame, on each side where it is free. */
export interface FieldReach {
  readonly start?: number | undefined;
  readonly end?: number | undefined;
  /** Above and below. A field that is as high as its frame does not need it. */
  readonly block?: number | undefined;
  /** The padding that the field has by itself. Browsers give it 2px unless the style says more. */
  readonly own?: number | undefined;
}
