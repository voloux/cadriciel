export interface TagActionFeedback {
  readonly changed: boolean;
  readonly rejected: boolean;
  readonly removed?: boolean | undefined;
  readonly boundary?: boolean | undefined;
}
