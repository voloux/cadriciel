import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface ChatThreadStyles {
  readonly sansFont: string;
  readonly ownBubbleBackground: string;
  readonly ownBubbleForeground: string;
  readonly otherBubbleBackground: string;
  readonly otherBubbleForeground: string;
  readonly brandAccentColor: string;
  readonly mutedColor: string;
  readonly dangerColor: string;
  readonly rootStyle: PrimitiveStyle;
  readonly emptyFrameStyle: PrimitiveStyle;
  readonly emptyTextStyle: PrimitiveStyle;
  readonly dateDividerRowStyle: PrimitiveStyle;
  readonly dateDividerLineStyle: PrimitiveStyle;
  readonly dateDividerTextStyle: PrimitiveStyle;
  readonly senderNameStyle: PrimitiveStyle;
  readonly bubbleRowStyle: PrimitiveStyle;
  readonly replyTextStyle: PrimitiveStyle;
  readonly metaRowStyle: PrimitiveStyle;
  readonly timestampStyle: PrimitiveStyle;
  readonly receiptWrapStyle: PrimitiveStyle;
  readonly typingContainerStyle: PrimitiveStyle;
  readonly typingDotsRowStyle: PrimitiveStyle;
  readonly typingTextStyle: PrimitiveStyle;
  readonly jumpWrapStyle: PrimitiveStyle;
  readonly jumpButtonStyle: PrimitiveStyle;
  readonly jumpTextStyle: PrimitiveStyle;
}
