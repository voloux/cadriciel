/** The pointer that has dragged something or held it for long. */
export interface ReleasedPointer {
  readonly currentTarget?: unknown;
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
}
