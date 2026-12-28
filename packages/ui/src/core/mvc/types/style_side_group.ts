/** A CSS shorthand for the sides, or corners, of a box, and the properties for each of them. */
export interface StyleSideGroup {
  readonly shorthand: string;
  /** Sides that face each other, or corners in the same row. */
  readonly pairs: ReadonlyArray<{
    /** The shorthand for both, if there is one. */
    readonly shorthand?: string;
    readonly physical: readonly [string, string];
    /** Their names in the direction of the text. */
    readonly logical: readonly [string, string];
    /** Whether the direction of the text decides which of the two a logical name stands for. */
    readonly isMirrored: boolean;
    /** Where their values are in the shorthand for all of them. */
    readonly positions: readonly [number, number];
  }>;
}
