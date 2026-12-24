import { useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { ChatThreadController } from "../controllers/chat_thread_controller.js";
import { ChatThreadStyleResolver } from "../styles/chat_thread_style_resolver.js";
import { resolveBubbleRadii } from "../styles/resolve_bubble_radii.js";
import { formatChatReceiptLabel } from "../utils/format_chat_receipt_label.js";
import { ChatMessageBubble } from "./ChatMessageBubble.js";

import type { ReactElement } from "react";

import type { ChatThreadProps } from "../types/chat_thread_props.js";
import type { ChatThreadState } from "../types/chat_thread_state.js";

export function ChatThread(props: ChatThreadProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const unreadCount = props.unreadCount ?? 0;
  const rootRef = useRef<unknown>(null);
  useFocusRecovery(rootRef);

  const [state, controller] = useMvcController<ChatThreadState, ChatThreadController>(
    () =>
      new ChatThreadController({
        messageCount: props.messages.length,
        typingUsers: props.typingUsers,
        unreadCount,
        reducedMotion,
      }),
    (activeController) => {
      activeController.syncOptions({
        messageCount: props.messages.length,
        typingUsers: props.typingUsers,
        unreadCount,
        reducedMotion,
      });
    },
  );

  const typingPresence = usePresence(state.typingText.length > 0, {
    exitDurationMs: 140,
    reducedMotion: state.reducedMotion,
  });
  const jumpPresence = usePresence(state.unreadCount > 0, {
    exitDurationMs: 140,
    reducedMotion: state.reducedMotion,
  });

  const styles = useMemo(
    () =>
      ChatThreadStyleResolver.resolve({
        tokens,
        config,
        scheme,
        state,
        typingEntered: typingPresence.phase === "entered",
        jumpEntered: jumpPresence.phase === "entered",
        style: props.style,
      }),
    [tokens, config, scheme, state, typingPresence.phase, jumpPresence.phase, props.style],
  );

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Conversation thread"}
      id={props.id}
      ref={rootRef}
      role="log"
      style={styles.rootStyle}
      testId={props.testId}
    >
      {props.messages.length === 0 ? (
        <SurfaceFrame
          emphasis="ghost"
          radius={tokens.radii.md}
          style={styles.emptyFrameStyle}
          tier="recessed"
        >
          <TextPrimitive as="span" style={styles.emptyTextStyle}>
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
          // Bubbles with several lines keep the corners of those with one.
          fullRadius: Math.min(
            tokens.radii.lg,
            tokens.typography.sm.lineHeight / 2 + (tokens.spacing["2"] ?? 8),
          ),
          tightRadius: tokens.radii.xs,
        });

        const bubbleBackground = isOwn ? styles.ownBubbleBackground : styles.otherBubbleBackground;
        const bubbleForeground = isOwn ? styles.ownBubbleForeground : styles.otherBubbleForeground;
        const isNewMessage = index >= state.initialMessageCount;

        return (
          <Box
            key={message.id}
            style={ChatThreadStyleResolver.resolveMessageWrapperStyle({
              tokens,
              isFirstInGroup,
              index,
              isNewMessage,
              reducedMotion: state.reducedMotion,
            })}
          >
            {showDateDivider ? (
              <Box
                role="separator"
                style={styles.dateDividerRowStyle}
                testId={
                  props.testId !== undefined ? `${props.testId}-date-${message.id}` : undefined
                }
              >
                <Box style={styles.dateDividerLineStyle} />
                <TextPrimitive as="span" style={styles.dateDividerTextStyle}>
                  {message.dateLabel}
                </TextPrimitive>
                <Box style={styles.dateDividerLineStyle} />
              </Box>
            ) : null}

            <Box
              onPointerEnter={() => {
                controller.setHoveredMessageId(message.id);
              }}
              onPointerLeave={() => {
                controller.clearHoveredMessageIdIf(message.id);
              }}
              style={ChatThreadStyleResolver.resolveMessageAlignmentStyle(tokens, isOwn)}
              testId={
                props.testId !== undefined ? `${props.testId}-message-${message.id}` : undefined
              }
            >
              {isFirstInGroup && !isOwn ? (
                <TextPrimitive as="span" style={styles.senderNameStyle}>
                  {message.senderName}
                </TextPrimitive>
              ) : null}

              <Box
                style={{ ...styles.bubbleRowStyle, flexDirection: isOwn ? "row-reverse" : "row" }}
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
                  reducedMotion={state.reducedMotion}
                  sansFont={styles.sansFont}
                  testId={props.testId}
                />

                {props.onReply !== undefined ? (
                  <PressablePrimitive
                    ariaLabel={`Reply to ${message.senderName}`}
                    onBlur={() => {
                      controller.clearFocusedReplyIdIf(message.id);
                    }}
                    onFocus={() => {
                      controller.setFocusedReplyId(message.id);
                    }}
                    onPress={() => {
                      props.onReply?.(message);
                    }}
                    style={ChatThreadStyleResolver.resolveReplyButtonStyle({
                      tokens,
                      scheme,
                      visible:
                        state.hoveredMessageId === message.id ||
                        state.focusedReplyId === message.id,
                      reducedMotion: state.reducedMotion,
                    })}
                    testId={
                      props.testId !== undefined ? `${props.testId}-reply-${message.id}` : undefined
                    }
                    type="button"
                  >
                    <TextPrimitive as="span" style={styles.replyTextStyle}>
                      Reply
                    </TextPrimitive>
                  </PressablePrimitive>
                ) : null}
              </Box>

              {isLastInGroup ? (
                <Box style={styles.metaRowStyle}>
                  <TextPrimitive as="span" style={styles.timestampStyle}>
                    {message.timestamp}
                  </TextPrimitive>
                  {isOwn && message.status !== undefined ? (
                    <Box
                      style={styles.receiptWrapStyle}
                      testId={
                        props.testId !== undefined
                          ? `${props.testId}-receipt-${message.id}`
                          : undefined
                      }
                    >
                      {message.status === "read" || message.status === "delivered" ? (
                        <Icon
                          color={
                            message.status === "read" ? styles.brandAccentColor : styles.mutedColor
                          }
                          name="check-lg"
                          size={12}
                        />
                      ) : null}
                      <TextPrimitive
                        as="span"
                        style={{
                          ...styles.replyTextStyle,
                          color:
                            message.status === "failed" ? styles.dangerColor : styles.mutedColor,
                        }}
                      >
                        {formatChatReceiptLabel(message.status)}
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
          style={styles.typingContainerStyle}
          testId={props.testId !== undefined ? `${props.testId}-typing` : undefined}
        >
          <Box ariaHidden style={styles.typingDotsRowStyle}>
            {["dot-1", "dot-2", "dot-3"].map((dotId, dotIdx) => (
              <Box
                key={dotId}
                style={ChatThreadStyleResolver.resolveTypingDotStyle({
                  tokens,
                  scheme,
                  dotIndex: dotIdx,
                  reducedMotion: state.reducedMotion,
                })}
              />
            ))}
          </Box>
          <TextPrimitive as="span" style={styles.typingTextStyle}>
            {state.typingText.length > 0 ? state.typingText : state.lastTypingText}
          </TextPrimitive>
        </Box>
      ) : null}

      {jumpPresence.isMounted ? (
        <Box style={styles.jumpWrapStyle}>
          <PressablePrimitive
            ariaLabel={`Jump to latest, ${String(state.unreadCount > 0 ? state.unreadCount : state.lastUnreadCount)} unread`}
            onPress={props.onJumpToLatest}
            style={styles.jumpButtonStyle}
            testId={props.testId !== undefined ? `${props.testId}-jump-latest` : undefined}
            type="button"
          >
            <Icon color={styles.brandAccentColor} name="chevron-down" size={14} />
            <TextPrimitive as="span" style={styles.jumpTextStyle}>
              {`Jump to latest (${String(state.unreadCount > 0 ? state.unreadCount : state.lastUnreadCount)})`}
            </TextPrimitive>
          </PressablePrimitive>
        </Box>
      ) : null}
    </Box>
  );
}
