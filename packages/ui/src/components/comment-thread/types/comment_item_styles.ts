import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface CommentItemStyles {
  readonly itemStyle: PrimitiveStyle;
  readonly cardStyle: PrimitiveStyle;
  readonly headerRowStyle: PrimitiveStyle;
  readonly authorGroupStyle: PrimitiveStyle;
  readonly authorTextStyle: PrimitiveStyle;
  readonly timestampTextStyle: PrimitiveStyle;
  readonly resolvedBadgeTextStyle: PrimitiveStyle;
  readonly resolveButtonStyle: PrimitiveStyle;
  readonly resolveIconColor: string;
  readonly resolveButtonTextStyle: PrimitiveStyle;
  readonly bodyTextStyle: PrimitiveStyle;
  readonly actionsRowStyle: PrimitiveStyle;
  readonly reactionTextStyle: PrimitiveStyle;
  readonly replyToggleButtonStyle: PrimitiveStyle;
  readonly replyToggleTextStyle: PrimitiveStyle;
  readonly replyComposerRowStyle: PrimitiveStyle;
  readonly replyInputStyle: PrimitiveStyle;
  readonly replySubmitButtonStyle: PrimitiveStyle;
  readonly replySubmitTextStyle: PrimitiveStyle;
  readonly repliesRowStyle: PrimitiveStyle;
  readonly railButtonStyle: PrimitiveStyle;
  readonly railLineStyle: PrimitiveStyle;
  readonly repliesColumnStyle: PrimitiveStyle;
  readonly hiddenRepliesButtonStyle: PrimitiveStyle;
  readonly hiddenRepliesTextStyle: PrimitiveStyle;
  readonly repliesInnerStyle: PrimitiveStyle;
  readonly repliesListStyle: PrimitiveStyle;
  readonly resolveReactionButtonStyle: (reacted: boolean) => PrimitiveStyle;
  readonly resolveReactionBumpStyle: (reacted: boolean) => PrimitiveStyle;
}
