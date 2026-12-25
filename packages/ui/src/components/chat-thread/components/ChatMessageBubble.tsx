import { Box, Icon, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useDoubleTap } from "../../../hooks/use-double-tap/index.js";
import { useLongPress } from "../../../hooks/use-long-press/index.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { ReactElement } from "react";

import type { ChatMessageBubbleProps } from "../types/chat_message_bubble_props.js";

export function ChatMessageBubble(props: ChatMessageBubbleProps): ReactElement {
  const {
    message,
    isOwn,
    bubbleRadii,
    bubbleBackground,
    bubbleForeground,
    sansFont,
    reducedMotion,
    testId,
    onReply,
    onQuickReact,
    onLongPressMessage,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const tactile = useTactileFeedback();

  const swipeEnabled = onReply !== undefined;
  const swipe = useSwipeGesture({
    axis: "horizontal",
    enabled: swipeEnabled,
    allowPositive: true,
    allowNegative: isOwn,
    thresholdPx: 44,
    maxOffsetPx: 64,
    onSwipeCommit: () => {
      tactile.trigger("impactLight");
      onReply?.(message);
    },
  });

  const doubleTap = useDoubleTap({
    enabled: onQuickReact !== undefined,
    onDoubleTap: () => {
      tactile.trigger("selection");
      onQuickReact?.(message.id);
    },
  });

  const longPress = useLongPress({
    enabled: onLongPressMessage !== undefined,
    onLongPress: () => {
      onLongPressMessage?.(message.id);
    },
  });

  const replyHintSize = TextScaleResolver.resolve(tokens, 22);
  const showReplyReveal = swipeEnabled && Math.abs(swipe.offsetPx) > 10;

  return (
    <Box
      style={{
        position: "relative",
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        minWidth: 0,
      }}
    >
      {showReplyReveal ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            insetInlineStart: swipe.direction > 0 ? -(replyHintSize + 4) : undefined,
            insetInlineEnd: swipe.direction < 0 ? -(replyHintSize + 4) : undefined,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: replyHintSize,
            height: replyHintSize,
            borderRadius: tokens.radii.full,
            backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
            pointerEvents: "none",
          }}
        >
          <Icon
            color={schemeTokens.ramps.brand.step11}
            mirrorInRtl={false}
            name={swipe.offsetPx > 0 ? "chevron-right" : "chevron-left"}
            size="xs"
          />
        </Box>
      ) : null}
      <Box
        onClick={
          onQuickReact !== undefined
            ? (event) => {
                doubleTap.handleTap(event);
              }
            : undefined
        }
        onLostPointerCapture={swipeEnabled ? swipe.handlers.onLostPointerCapture : undefined}
        onPointerCancel={(event) => {
          if (swipeEnabled) {
            swipe.handlers.onPointerCancel(event);
          }
          longPress.handlers.onPointerCancel(event);
        }}
        onPointerDown={(event) => {
          if (swipeEnabled) {
            swipe.handlers.onPointerDown(event);
          }
          longPress.handlers.onPointerDown(event);
        }}
        onPointerLeave={() => {
          longPress.handlers.onPointerLeave();
        }}
        onPointerMove={(event) => {
          if (swipeEnabled) {
            swipe.handlers.onPointerMove(event);
          }
          longPress.handlers.onPointerMove(event);
        }}
        onPointerUp={(event) => {
          if (swipeEnabled) {
            swipe.handlers.onPointerUp(event);
          }
          longPress.handlers.onPointerUp(event);
        }}
        style={{
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
          gap: tokens.spacing["1"] ?? 4,
          paddingInline: tokens.spacing["3"] ?? 12,
          paddingBlock: tokens.spacing["2"] ?? 8,
          backgroundColor: bubbleBackground,
          color: bubbleForeground,
          touchAction: swipe.touchAction,
          transform:
            swipe.offsetPx !== 0 ? `translate3d(${String(swipe.offsetPx)}px, 0, 0)` : undefined,
          transition:
            !swipe.isSwiping && !reducedMotion
              ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
              : undefined,
          ...bubbleRadii,
        }}
        swipeDirections={swipe.swipeDirections}
        testId={testId !== undefined ? `${testId}-bubble-${message.id}` : undefined}
      >
        {message.replyToPreview !== undefined && message.replyToPreview.length > 0 ? (
          <Box
            style={{
              borderInlineStartWidth: 2,
              borderInlineStartStyle: "solid",
              borderInlineStartColor: isOwn
                ? schemeTokens.ramps.brand.onSolid
                : schemeTokens.ramps.brand.step8,
              paddingInlineStart: tokens.spacing["2"] ?? 8,
              opacity: 0.85,
            }}
          >
            {message.replyToSender !== undefined && message.replyToSender.length > 0 ? (
              <TextPrimitive
                as="span"
                style={{
                  display: "block",
                  fontFamily: sansFont,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                  color: bubbleForeground,
                }}
              >
                {message.replyToSender}
              </TextPrimitive>
            ) : null}
            <TextPrimitive
              as="span"
              style={{
                display: "block",
                fontFamily: sansFont,
                fontSize: tokens.typography.xs.fontSize,
                color: bubbleForeground,
              }}
            >
              {message.replyToPreview}
            </TextPrimitive>
          </Box>
        ) : null}

        <TextPrimitive
          as="span"
          style={{
            fontFamily: sansFont,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
            color: bubbleForeground,
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
          }}
        >
          {message.body}
        </TextPrimitive>
      </Box>
    </Box>
  );
}
