import { useMemo, useState } from "react";

import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useDoubleTap } from "../../../hooks/use-double-tap.js";
import { useLongPress } from "../../../hooks/use-long-press.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveBubbleRadii } from "../styles/resolve-bubble-radii.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ChatMessageStatus } from "../types/chat-message-status.js";
import type { ChatMessage } from "../types/chat-message.js";
import type { ChatThreadProps } from "../types/chat-thread-props.js";

interface ChatMessageBubbleProps {
  readonly message: ChatMessage;
  readonly isOwn: boolean;
  readonly bubbleRadii: PrimitiveStyle;
  readonly bubbleBackground: string;
  readonly bubbleForeground: string;
  readonly sansFont: string;
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onReply: ((message: ChatMessage) => void) | undefined;
  readonly onQuickReact: ((messageId: string) => void) | undefined;
  readonly onLongPressMessage: ((messageId: string) => void) | undefined;
}

function ChatMessageBubble(bubbleProps: ChatMessageBubbleProps): ReactElement {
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
  } = bubbleProps;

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

  const showReplyReveal = swipeEnabled && Math.abs(swipe.offsetPx) > 10;

  return (
    <Box
      style={{
        position: "relative",
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
      }}
    >
      {showReplyReveal ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            // `offsetPx` is physical but the insets are logical, so pick the side from the
            // logical swipe direction: the gap opens on the edge the bubble moves away from.
            insetInlineStart: swipe.direction > 0 ? -26 : undefined,
            insetInlineEnd: swipe.direction < 0 ? -26 : undefined,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 22,
            height: 22,
            borderRadius: tokens.radii.full,
            backgroundColor: schemeTokens.ramps.brand.step3,
            pointerEvents: "none",
          }}
        >
          <Icon
            color={schemeTokens.ramps.brand.step11}
            name={swipe.offsetPx > 0 ? "chevron-right" : "chevron-left"}
            size={12}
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
          gap: tokens.spacing["1"] ?? 4,
          paddingInline: tokens.spacing["3"] ?? 12,
          paddingBlock: tokens.spacing["2"] ?? 8,
          backgroundColor: bubbleBackground,
          color: bubbleForeground,
          touchAction: swipeEnabled ? "pan-y" : undefined,
          transform:
            swipe.offsetPx !== 0 ? `translate3d(${String(swipe.offsetPx)}px, 0, 0)` : undefined,
          transition:
            !swipe.isSwiping && !reducedMotion
              ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
              : undefined,
          ...bubbleRadii,
        }}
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
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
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
          }}
        >
          {message.body}
        </TextPrimitive>
      </Box>
    </Box>
  );
}

function formatReceiptLabel(status: ChatMessageStatus): string {
  switch (status) {
    case "sending": {
      return "Sending";
    }
    case "sent": {
      return "Sent";
    }
    case "delivered": {
      return "Delivered";
    }
    case "read": {
      return "Read";
    }
    case "failed": {
      return "Failed";
    }
  }
}

export function ChatThread(props: ChatThreadProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const typingUsers = props.typingUsers;
  const unreadCount = props.unreadCount ?? 0;
  const [initialMessageCount, setInitialMessageCount] = useState<number>(
    () => props.messages.length,
  );
  const [hoveredMessageId, setHoveredMessageId] = useState<string | null>(null);
  const [focusedReplyId, setFocusedReplyId] = useState<string | null>(null);
  if (props.messages.length < initialMessageCount) {
    setInitialMessageCount(props.messages.length);
  }

  const typingText = useMemo(() => {
    const users = typingUsers ?? [];
    if (users.length === 0) {
      return "";
    }
    if (users.length === 1) {
      return `${users[0] ?? ""} is typing`;
    }
    if (users.length === 2) {
      return `${users[0] ?? ""} and ${users[1] ?? ""} are typing`;
    }
    return `${users[0] ?? ""} and ${String(users.length - 1)} others are typing`;
  }, [typingUsers]);

  const [lastTypingText, setLastTypingText] = useState<string>(typingText);
  if (typingText.length > 0 && typingText !== lastTypingText) {
    setLastTypingText(typingText);
  }
  const typingPresence = usePresence(typingText.length > 0, { exitDurationMs: 140, reducedMotion });

  const [lastUnreadCount, setLastUnreadCount] = useState<number>(unreadCount);
  if (unreadCount > 0 && unreadCount !== lastUnreadCount) {
    setLastUnreadCount(unreadCount);
  }
  const jumpPresence = usePresence(unreadCount > 0, { exitDurationMs: 140, reducedMotion });

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Conversation thread"}
      id={props.id}
      role="log"
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["2"] ?? 8,
        width: "100%",
        boxSizing: "border-box",
        ...props.style,
      }}
      testId={props.testId}
    >
      {props.messages.length === 0 ? (
        <SurfaceFrame
          emphasis="ghost"
          radius={tokens.radii.md}
          style={{
            paddingBlock: tokens.spacing["6"] ?? 24,
            paddingInline: tokens.spacing["4"] ?? 16,
            textAlign: "center",
          }}
          tier="recessed"
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily: sansFont,
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
              color: schemeTokens.foregroundMuted,
            }}
          >
            {props.emptyText ?? "No messages yet."}
          </TextPrimitive>
        </SurfaceFrame>
      ) : null}

      {props.messages.map((message, index) => {
        const previous = index > 0 ? props.messages[index - 1] : undefined;
        const next = index < props.messages.length - 1 ? props.messages[index + 1] : undefined;

        const isOwn =
          message.isCurrentUser === true ||
          (props.currentUserId !== undefined && message.senderId === props.currentUserId);

        const showDateDivider =
          message.dateLabel !== undefined &&
          message.dateLabel.length > 0 &&
          (previous === undefined || previous.dateLabel !== message.dateLabel);

        const isFirstInGroup =
          showDateDivider || previous === undefined || previous.senderId !== message.senderId;
        const isLastInGroup =
          next === undefined ||
          next.senderId !== message.senderId ||
          (next.dateLabel !== undefined && next.dateLabel !== message.dateLabel);

        const bubbleRadii = resolveBubbleRadii({
          isOwn,
          isFirstInGroup,
          isLastInGroup,
          fullRadius: tokens.radii.lg,
          tightRadius: tokens.radii.xs,
        });

        const bubbleBackground = isOwn
          ? schemeTokens.ramps.brand.step9
          : schemeTokens.ramps.neutral.step3;
        const bubbleForeground = isOwn ? schemeTokens.ramps.brand.onSolid : schemeTokens.foreground;

        const isNewMessage = index >= initialMessageCount;

        return (
          <Box
            key={message.id}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: tokens.spacing["1"] ?? 4,
              marginTop: isFirstInGroup && index > 0 ? (tokens.spacing["2"] ?? 8) : 0,
              animation:
                isNewMessage && !reducedMotion
                  ? "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both"
                  : undefined,
            }}
          >
            {showDateDivider ? (
              <Box
                role="separator"
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["3"] ?? 12,
                  marginBlock: tokens.spacing["2"] ?? 8,
                }}
                testId={
                  props.testId !== undefined ? `${props.testId}-date-${message.id}` : undefined
                }
              >
                <Box style={{ flex: 1, height: 1, backgroundColor: schemeTokens.borderSubtle }} />
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: sansFont,
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  {message.dateLabel}
                </TextPrimitive>
                <Box style={{ flex: 1, height: 1, backgroundColor: schemeTokens.borderSubtle }} />
              </Box>
            ) : null}

            <Box
              onPointerEnter={() => {
                setHoveredMessageId(message.id);
              }}
              onPointerLeave={() => {
                setHoveredMessageId((prev) => (prev === message.id ? null : prev));
              }}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: isOwn ? "flex-end" : "flex-start",
                gap: tokens.spacing["1"] ?? 4,
              }}
              testId={
                props.testId !== undefined ? `${props.testId}-message-${message.id}` : undefined
              }
            >
              {isFirstInGroup && !isOwn ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: sansFont,
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    color: schemeTokens.foregroundMuted,
                    paddingInline: tokens.spacing["1"] ?? 4,
                  }}
                >
                  {message.senderName}
                </TextPrimitive>
              ) : null}

              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "flex-end",
                  gap: tokens.spacing["2"] ?? 8,
                  maxWidth: "82%",
                }}
              >
                <ChatMessageBubble
                  bubbleBackground={bubbleBackground}
                  bubbleForeground={bubbleForeground}
                  bubbleRadii={bubbleRadii}
                  isOwn={isOwn}
                  message={message}
                  onLongPressMessage={props.onLongPressMessage}
                  onQuickReact={props.onQuickReact}
                  onReply={props.onReply}
                  reducedMotion={reducedMotion}
                  sansFont={sansFont}
                  testId={props.testId}
                />

                {props.onReply !== undefined ? (
                  <PressablePrimitive
                    ariaLabel={`Reply to ${message.senderName}`}
                    onBlur={() => {
                      setFocusedReplyId((prev) => (prev === message.id ? null : prev));
                    }}
                    onFocus={() => {
                      setFocusedReplyId(message.id);
                    }}
                    onPress={() => {
                      props.onReply?.(message);
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      paddingInline: tokens.spacing["2"] ?? 8,
                      paddingBlock: tokens.spacing["1"] ?? 4,
                      borderRadius: tokens.radii.sm,
                      borderWidth: 1,
                      borderStyle: "solid",
                      borderColor: schemeTokens.borderSubtle,
                      backgroundColor: "transparent",
                      color: schemeTokens.foregroundMuted,
                      cursor: "pointer",
                      opacity:
                        hoveredMessageId === message.id || focusedReplyId === message.id ? 1 : 0,
                      transition: reducedMotion
                        ? undefined
                        : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                    }}
                    testId={
                      props.testId !== undefined ? `${props.testId}-reply-${message.id}` : undefined
                    }
                    type="button"
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily: sansFont,
                        fontSize: tokens.typography.xs.fontSize,
                        color: schemeTokens.foregroundMuted,
                      }}
                    >
                      Reply
                    </TextPrimitive>
                  </PressablePrimitive>
                ) : null}
              </Box>

              {isLastInGroup ? (
                <Box
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tokens.spacing["2"] ?? 8,
                    paddingInline: tokens.spacing["1"] ?? 4,
                  }}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: sansFont,
                      fontSize: tokens.typography.xs.fontSize,
                      fontVariantNumeric: "tabular-nums",
                      color: schemeTokens.foregroundMuted,
                    }}
                  >
                    {message.timestamp}
                  </TextPrimitive>
                  {isOwn && message.status !== undefined ? (
                    <Box
                      style={{
                        display: "inline-flex",
                        flexDirection: "row",
                        alignItems: "center",
                        gap: tokens.spacing["1"] ?? 4,
                      }}
                      testId={
                        props.testId !== undefined
                          ? `${props.testId}-receipt-${message.id}`
                          : undefined
                      }
                    >
                      {message.status === "read" || message.status === "delivered" ? (
                        <Icon
                          color={
                            message.status === "read"
                              ? schemeTokens.ramps.brand.step11
                              : schemeTokens.foregroundMuted
                          }
                          name="check-lg"
                          size={12}
                        />
                      ) : null}
                      <TextPrimitive
                        as="span"
                        style={{
                          fontFamily: sansFont,
                          fontSize: tokens.typography.xs.fontSize,
                          color:
                            message.status === "failed"
                              ? schemeTokens.ramps.danger.step11
                              : schemeTokens.foregroundMuted,
                        }}
                      >
                        {formatReceiptLabel(message.status)}
                      </TextPrimitive>
                    </Box>
                  ) : null}
                </Box>
              ) : null}
            </Box>
          </Box>
        );
      })}

      {typingPresence.isMounted ? (
        <Box
          ariaLive="polite"
          role="status"
          style={{
            display: "inline-flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["2"] ?? 8,
            paddingInline: tokens.spacing["3"] ?? 12,
            paddingBlock: tokens.spacing["2"] ?? 8,
            borderRadius: tokens.radii.full,
            backgroundColor: schemeTokens.ramps.neutral.step3,
            alignSelf: "flex-start",
            opacity: typingPresence.phase === "entered" ? 1 : 0,
            transform:
              typingPresence.phase === "entered"
                ? "translate3d(0, 0, 0) scale(1)"
                : "translate3d(0, 6px, 0) scale(0.96)",
            transition: reducedMotion
              ? undefined
              : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          testId={props.testId !== undefined ? `${props.testId}-typing` : undefined}
        >
          <Box
            ariaHidden
            style={{ display: "inline-flex", flexDirection: "row", alignItems: "center", gap: 3 }}
          >
            {["dot-1", "dot-2", "dot-3"].map((dotId, dotIdx) => (
              <Box
                key={dotId}
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: tokens.radii.full,
                  backgroundColor: schemeTokens.foregroundMuted,
                  animation: reducedMotion
                    ? undefined
                    : `vx-bounce-dot 1.1s ease-in-out ${String(dotIdx * 160)}ms infinite`,
                }}
              />
            ))}
          </Box>
          <TextPrimitive
            as="span"
            style={{
              fontFamily: sansFont,
              fontSize: tokens.typography.xs.fontSize,
              color: schemeTokens.foregroundMuted,
            }}
          >
            {typingText.length > 0 ? typingText : lastTypingText}
          </TextPrimitive>
        </Box>
      ) : null}

      {jumpPresence.isMounted ? (
        <Box
          style={{
            display: "flex",
            justifyContent: "center",
            paddingTop: tokens.spacing["2"] ?? 8,
            opacity: jumpPresence.phase === "entered" ? 1 : 0,
            transform:
              jumpPresence.phase === "entered"
                ? "translate3d(0, 0, 0) scale(1)"
                : "translate3d(0, 8px, 0) scale(0.94)",
            transition: reducedMotion
              ? undefined
              : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
        >
          <PressablePrimitive
            ariaLabel={`Jump to latest, ${String(unreadCount > 0 ? unreadCount : lastUnreadCount)} unread`}
            onPress={props.onJumpToLatest}
            style={{
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["2"] ?? 8,
              paddingInline: tokens.spacing["3"] ?? 12,
              paddingBlock: tokens.spacing["2"] ?? 8,
              borderRadius: tokens.radii.full,
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.ramps.brand.step7,
              backgroundColor: schemeTokens.ramps.brand.step3,
              color: schemeTokens.ramps.brand.step11,
              cursor: "pointer",
            }}
            testId={props.testId !== undefined ? `${props.testId}-jump-latest` : undefined}
            type="button"
          >
            <Icon color={schemeTokens.ramps.brand.step11} name="chevron-down" size={14} />
            <TextPrimitive
              as="span"
              style={{
                fontFamily: sansFont,
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: resolveFontWeight(config.typography.weights.semibold),
                fontVariantNumeric: "tabular-nums",
                color: schemeTokens.ramps.brand.step11,
              }}
            >
              {`Jump to latest (${String(unreadCount > 0 ? unreadCount : lastUnreadCount)})`}
            </TextPrimitive>
          </PressablePrimitive>
        </Box>
      ) : null}
    </Box>
  );
}
