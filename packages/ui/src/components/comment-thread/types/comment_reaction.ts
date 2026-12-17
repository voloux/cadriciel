export interface CommentReaction {
  readonly emoji: string;
  readonly count: number;
  readonly reacted?: boolean | undefined;
}
