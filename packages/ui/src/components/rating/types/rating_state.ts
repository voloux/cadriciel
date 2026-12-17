export interface RatingState {
  readonly value: number;
  readonly max: number;
  readonly allowHalf: boolean;
  readonly step: number;
  readonly readOnly: boolean;
  readonly disabled: boolean;
  readonly focused: boolean;
  readonly hoverValue: number | null;
  readonly committedStar: number | null;
}
