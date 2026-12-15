export interface HighlightSegment {
  readonly key: string;
  readonly text: string;
  readonly isMatch: boolean;
  readonly matchIndex: number | null;
}
