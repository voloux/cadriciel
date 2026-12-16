import { useEffect, useRef, useState } from "react";

import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { countNestedReplies } from "../utils/count-nested-replies.js";

import type { ReactElement } from "react";

import type { CommentItemProps } from "../types/comment-item-props.js";

export function CommentItem(props: CommentItemProps): ReactElement {
  const { comment, depth, index = 0, collapsedIds, onReply, onToggleCollapse, testId } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const staggerDelay = useStaggerDelay(index, {
    reducedMotion,
    durationScale: config.motion.durationScale,
  });

  const [replyOpen, setReplyOpen] = useState(false);
  const [replyDraft, setReplyDraft] = useState("");
  const replyToggleRef = useRef<unknown>(null);
  const replyInputRef = useRef<unknown>(null);

  // Opening the composer moves focus into it so the user can type straight away.
  useEffect(() => {
    if (replyOpen) {
      focusDomElement(replyInputRef.current);
    }
  }, [replyOpen]);

  const replies = comment.replies ?? [];
  const hasReplies = replies.length > 0;
  const isCollapsed = collapsedIds.has(comment.id);
  const repliesCollapsible = useCollapsible({ open: !isCollapsed, durationMs: 200 });
  const hiddenCount = countNestedReplies(replies);
  const resolved = comment.resolved === true;
  const reactions = comment.reactions ?? [];

  function handleSubmitReply(): void {
    const trimmed = replyDraft.trim();
    if (trimmed.length === 0) {
      return;
    }
    onReply?.(comment.id, trimmed);
    setReplyDraft("");
    setReplyOpen(false);
    // The composer (and the focused input or Post button) unmounts; hand focus back to the
    // toggle instead of dropping it to the document body.
    focusDomElement(replyToggleRef.current);
  }

  const clampedDepth = Math.min(depth, 5);
  const shouldIndent = depth > 0 && depth <= clampedDepth;

  return (
    <Box
      as="li"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["2"] ?? 8,
        paddingInlineStart: shouldIndent ? (tokens.spacing["4"] ?? 16) : 0,
        animation: reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
        animationDelay: staggerDelay,
      }}
      testId={testId !== undefined ? `${testId}-item-${comment.id}` : undefined}
    >
      <SurfaceFrame
        emphasis={depth > 0 ? "ghost" : "outline"}
        radius={tokens.radii.md}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: tokens.spacing["2"] ?? 8,
          padding: depth > 0 ? (tokens.spacing["2"] ?? 8) : (tokens.spacing["3"] ?? 12),
          opacity: resolved ? 0.72 : 1,
        }}
        tier="base"
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: tokens.spacing["2"] ?? 8,
          }}
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["2"] ?? 8,
            }}
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: sansFont,
                fontSize: tokens.typography.sm.fontSize,
                fontWeight: resolveFontWeight(config.typography.weights.semibold),
                color: schemeTokens.foreground,
              }}
            >
              {comment.author}
            </TextPrimitive>
            <TextPrimitive
              as="span"
              style={{
                fontFamily: sansFont,
                fontSize: tokens.typography.xs.fontSize,
                fontVariantNumeric: "tabular-nums",
                color: schemeTokens.foregroundMuted,
              }}
            >
              {comment.timestamp}
            </TextPrimitive>
            {resolved ? (
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: sansFont,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  color: schemeTokens.ramps.success.step11,
                }}
                testId={testId !== undefined ? `${testId}-resolved-badge-${comment.id}` : undefined}
              >
                Resolved
              </TextPrimitive>
            ) : null}
          </Box>

          {props.onToggleResolve !== undefined ? (
            <PressablePrimitive
              ariaLabel={resolved ? "Reopen comment thread" : "Resolve comment thread"}
              ariaPressed={resolved}
              onPress={() => {
                props.onToggleResolve?.(comment.id, !resolved);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: tokens.spacing["1"] ?? 4,
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: 2,
                borderRadius: tokens.radii.sm,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: resolved
                  ? schemeTokens.ramps.success.step7
                  : schemeTokens.borderSubtle,
                backgroundColor: resolved ? schemeTokens.ramps.success.step3 : "transparent",
                cursor: "pointer",
              }}
              testId={testId !== undefined ? `${testId}-resolve-${comment.id}` : undefined}
              type="button"
            >
              <Icon
                color={resolved ? schemeTokens.ramps.success.step11 : schemeTokens.foregroundMuted}
                name="check-lg"
                size={12}
              />
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: sansFont,
                  fontSize: tokens.typography.xs.fontSize,
                  color: resolved
                    ? schemeTokens.ramps.success.step11
                    : schemeTokens.foregroundMuted,
                }}
              >
                {resolved ? "Resolved" : "Resolve"}
              </TextPrimitive>
            </PressablePrimitive>
          ) : null}
        </Box>

        <TextPrimitive
          as="p"
          style={{
            margin: 0,
            fontFamily: sansFont,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
            color: schemeTokens.foreground,
            whiteSpace: "pre-wrap",
          }}
        >
          {comment.body}
        </TextPrimitive>

        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            gap: tokens.spacing["2"] ?? 8,
          }}
        >
          {reactions.map((reaction) => (
            <PressablePrimitive
              key={reaction.emoji}
              ariaLabel={`React with ${reaction.emoji}`}
              ariaPressed={reaction.reacted === true}
              onPress={() => {
                props.onReact?.(comment.id, reaction.emoji);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: tokens.spacing["1"] ?? 4,
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: 2,
                borderRadius: tokens.radii.full,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor:
                  reaction.reacted === true
                    ? schemeTokens.ramps.brand.step7
                    : schemeTokens.borderSubtle,
                backgroundColor:
                  reaction.reacted === true
                    ? schemeTokens.ramps.brand.step3
                    : schemeTokens.ramps.neutral.step2,
                cursor: "pointer",
                transition: reducedMotion
                  ? undefined
                  : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
              testId={
                testId !== undefined
                  ? `${testId}-reaction-${comment.id}-${reaction.emoji}`
                  : undefined
              }
              type="button"
            >
              <Box
                key={`${reaction.emoji}-${String(reaction.count)}-${String(reaction.reacted === true)}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  animation:
                    reaction.reacted === true && !reducedMotion
                      ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: sansFont,
                    fontSize: tokens.typography.xs.fontSize,
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.foreground,
                  }}
                >
                  {`${reaction.emoji} ${String(reaction.count)}`}
                </TextPrimitive>
              </Box>
            </PressablePrimitive>
          ))}

          {props.onReply !== undefined ? (
            <PressablePrimitive
              ariaExpanded={replyOpen}
              onPress={() => {
                setReplyOpen((previous) => !previous);
              }}
              ref={replyToggleRef}
              style={{
                display: "inline-flex",
                alignItems: "center",
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: 2,
                borderRadius: tokens.radii.sm,
                borderWidth: 0,
                backgroundColor: "transparent",
                cursor: "pointer",
              }}
              testId={testId !== undefined ? `${testId}-reply-toggle-${comment.id}` : undefined}
              type="button"
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: sansFont,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.medium),
                  color: schemeTokens.ramps.brand.step11,
                }}
              >
                {replyOpen ? "Cancel" : "Reply"}
              </TextPrimitive>
            </PressablePrimitive>
          ) : null}
        </Box>

        {replyOpen ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["2"] ?? 8,
              paddingTop: tokens.spacing["1"] ?? 4,
              animation: reducedMotion
                ? undefined
                : "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
            testId={testId !== undefined ? `${testId}-reply-composer-${comment.id}` : undefined}
          >
            <TextInputPrimitive
              ariaLabel={`Reply to ${comment.author}`}
              onChangeText={setReplyDraft}
              onSubmit={handleSubmitReply}
              placeholder="Write a reply..."
              ref={replyInputRef}
              style={{
                flex: 1,
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderRadius: tokens.radii.sm,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderSubtle,
                fontFamily: sansFont,
                fontSize: tokens.typography.sm.fontSize,
                color: schemeTokens.foreground,
                backgroundColor: schemeTokens.ramps.neutral.step1,
              }}
              testId={testId !== undefined ? `${testId}-reply-input-${comment.id}` : undefined}
              value={replyDraft}
            />
            <PressablePrimitive
              disabled={replyDraft.trim().length === 0}
              onPress={handleSubmitReply}
              style={{
                display: "inline-flex",
                alignItems: "center",
                paddingInline: tokens.spacing["3"] ?? 12,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderRadius: tokens.radii.sm,
                borderWidth: 0,
                backgroundColor: schemeTokens.ramps.brand.step9,
                opacity: replyDraft.trim().length > 0 ? 1 : 0.45,
                cursor: replyDraft.trim().length > 0 ? "pointer" : "not-allowed",
              }}
              testId={testId !== undefined ? `${testId}-reply-submit-${comment.id}` : undefined}
              type="button"
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: sansFont,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  color: schemeTokens.ramps.brand.onSolid,
                }}
              >
                Post
              </TextPrimitive>
            </PressablePrimitive>
          </Box>
        ) : null}
      </SurfaceFrame>

      {hasReplies ? (
        <Box style={{ display: "flex", flexDirection: "row", gap: tokens.spacing["2"] ?? 8 }}>
          <PressablePrimitive
            ariaExpanded={!isCollapsed}
            ariaLabel={
              isCollapsed
                ? `Expand ${String(hiddenCount)} hidden replies`
                : `Collapse replies to ${comment.author}`
            }
            onPress={() => {
              onToggleCollapse(comment.id);
            }}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 14,
              borderWidth: 0,
              backgroundColor: "transparent",
              padding: 0,
              cursor: "pointer",
              flexShrink: 0,
            }}
            testId={testId !== undefined ? `${testId}-rail-${comment.id}` : undefined}
            type="button"
          >
            <Box
              style={{
                width: 2,
                height: "100%",
                minHeight: 20,
                borderRadius: tokens.radii.full,
                backgroundColor: isCollapsed
                  ? schemeTokens.ramps.brand.step7
                  : schemeTokens.borderSubtle,
              }}
            />
          </PressablePrimitive>

          <Box
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: tokens.spacing["2"] ?? 8,
            }}
          >
            {isCollapsed ? (
              <PressablePrimitive
                onPress={() => {
                  onToggleCollapse(comment.id);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  alignSelf: "flex-start",
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: schemeTokens.borderSubtle,
                  backgroundColor: schemeTokens.ramps.neutral.step2,
                  cursor: "pointer",
                }}
                testId={testId !== undefined ? `${testId}-hidden-replies-${comment.id}` : undefined}
                type="button"
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: sansFont,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.ramps.brand.step11,
                  }}
                >
                  {`+${String(hiddenCount)} hidden ${hiddenCount === 1 ? "reply" : "replies"}`}
                </TextPrimitive>
              </PressablePrimitive>
            ) : null}
            {repliesCollapsible.isMounted ? (
              <Box
                style={{
                  display: "grid",
                  gridTemplateRows: repliesCollapsible.isExpanded ? "1fr" : "0fr",
                  opacity: repliesCollapsible.isExpanded ? 1 : 0,
                  transition: repliesCollapsible.containerStyle.transition,
                }}
              >
                <Box style={{ overflow: "hidden", minHeight: 0 }}>
                  <Box
                    as="ul"
                    style={{
                      listStyle: "none",
                      margin: 0,
                      padding: 0,
                      display: "flex",
                      flexDirection: "column",
                      gap: tokens.spacing["2"] ?? 8,
                    }}
                  >
                    {replies.map((reply, replyIdx) => (
                      <CommentItem
                        key={reply.id}
                        collapsedIds={collapsedIds}
                        comment={reply}
                        depth={depth + 1}
                        index={replyIdx}
                        onReact={props.onReact}
                        onReply={props.onReply}
                        onToggleCollapse={onToggleCollapse}
                        onToggleResolve={props.onToggleResolve}
                        testId={testId}
                      />
                    ))}
                  </Box>
                </Box>
              </Box>
            ) : null}
          </Box>
        </Box>
      ) : null}
    </Box>
  );
}
