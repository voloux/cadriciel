import { useEffect, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay/index.js";
import { DomInteractionController, FoldStyleResolver } from "../../../shared/index.js";
import { FormFieldContext } from "../../form-field/index.js";
import { TextField } from "../../text-field/index.js";
import { CommentItemController } from "../controllers/comment_item_controller.js";
import { CommentItemStyleResolver } from "../styles/comment_item_style_resolver.js";
import { countNestedReplies } from "../utils/count_nested_replies.js";

import type { ReactElement } from "react";

import type { CommentItemProps } from "../types/comment_item_props.js";
import type { CommentItemState } from "../types/comment_item_state.js";

export function CommentItem(props: CommentItemProps): ReactElement {
  const { comment, depth, index = 0, collapsedIds, onReply, onToggleCollapse, testId } = props;
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const staggerDelay = useStaggerDelay(index, {
    reducedMotion,
    durationScale: config.motion.durationScale,
  });

  const [state, controller] = useMvcController<CommentItemState, CommentItemController>(() =>
    CommentItemController.create(),
  );
  const replyToggleRef = useRef<unknown>(null);
  const replyInputRef = useRef<unknown>(null);

  useEffect(() => {
    controller.focusReplyInputIfOpen(replyInputRef.current);
  }, [controller, state.replyOpen]);

  const replies = comment.replies ?? [];
  const hasReplies = replies.length > 0;
  const isCollapsed = collapsedIds.has(comment.id);
  const repliesCollapsible = useCollapsible({ open: !isCollapsed, durationMs: 200 });
  const hiddenCount = countNestedReplies(replies);
  const resolved = comment.resolved === true;
  const reactions = comment.reactions ?? [];
  const canSubmitReply = controller.canSubmitReply();
  const shouldIndent = controller.shouldIndent(depth);

  const styles = CommentItemStyleResolver.instance.resolve({
    config,
    tokens,
    scheme,
    depth,
    shouldIndent,
    resolved,
    isCollapsed,
    canSubmitReply,
    hasReactions: reactions.length > 0,
    reducedMotion,
    staggerDelay,
  });

  return (
    <Box
      as="li"
      style={styles.itemStyle}
      testId={testId !== undefined ? `${testId}-item-${comment.id}` : undefined}
    >
      <SurfaceFrame
        emphasis={depth > 0 ? "ghost" : "outline"}
        radius={tokens.radii.md}
        style={styles.cardStyle}
        tier="base"
      >
        <Box style={styles.headerRowStyle}>
          <Box style={styles.authorGroupStyle}>
            <TextPrimitive as="span" style={styles.authorTextStyle}>
              {comment.author}
            </TextPrimitive>
            <TextPrimitive as="span" style={styles.timestampTextStyle}>
              {comment.timestamp}
            </TextPrimitive>
            {resolved ? (
              <TextPrimitive
                as="span"
                style={styles.resolvedBadgeTextStyle}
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
              expandHitTarget
              onPress={() => {
                props.onToggleResolve?.(comment.id, !resolved);
              }}
              style={styles.resolveButtonStyle}
              testId={testId !== undefined ? `${testId}-resolve-${comment.id}` : undefined}
              type="button"
            >
              <Icon color={styles.resolveIconColor} name="check-lg" size="xs" />
              <TextPrimitive as="span" style={styles.resolveButtonTextStyle}>
                {resolved ? "Resolved" : "Resolve"}
              </TextPrimitive>
            </PressablePrimitive>
          ) : null}
        </Box>

        <TextPrimitive as="p" style={styles.bodyTextStyle}>
          {comment.body}
        </TextPrimitive>

        <Box style={styles.actionsRowStyle}>
          {reactions.map((reaction) => {
            const reacted = reaction.reacted === true;
            return (
              <PressablePrimitive
                key={reaction.emoji}
                ariaLabel={`React with ${reaction.emoji}`}
                ariaPressed={reacted}
                onPress={() => {
                  props.onReact?.(comment.id, reaction.emoji);
                }}
                style={styles.resolveReactionButtonStyle(reacted)}
                testId={
                  testId !== undefined
                    ? `${testId}-reaction-${comment.id}-${reaction.emoji}`
                    : undefined
                }
                type="button"
              >
                <Box
                  key={`${reaction.emoji}-${String(reaction.count)}-${String(reacted)}`}
                  style={styles.resolveReactionBumpStyle(reacted)}
                >
                  <TextPrimitive as="span" style={styles.reactionTextStyle}>
                    {`${reaction.emoji} ${String(reaction.count)}`}
                  </TextPrimitive>
                </Box>
              </PressablePrimitive>
            );
          })}

          {props.onReply !== undefined ? (
            <PressablePrimitive
              ariaExpanded={state.replyOpen}
              expandHitTarget
              onPress={() => {
                controller.toggleReplyOpen();
              }}
              ref={replyToggleRef}
              style={styles.replyToggleButtonStyle}
              testId={testId !== undefined ? `${testId}-reply-toggle-${comment.id}` : undefined}
              type="button"
            >
              <TextPrimitive as="span" style={styles.replyToggleTextStyle}>
                {state.replyOpen ? messages.cancel : "Reply"}
              </TextPrimitive>
            </PressablePrimitive>
          ) : null}
        </Box>

        {state.replyOpen ? (
          <Box
            onKeyDown={DomInteractionController.keepEnter}
            style={styles.replyComposerRowStyle}
            testId={testId !== undefined ? `${testId}-reply-composer-${comment.id}` : undefined}
          >
            <FormFieldContext value={undefined}>
              <TextField
                ariaLabel={`Reply to ${comment.author}`}
                enterKeyHint="send"
                onChange={(nextDraft) => {
                  controller.setReplyDraft(nextDraft);
                }}
                onSubmit={() => {
                  controller.submitReply(comment.id, onReply, replyToggleRef.current);
                }}
                placeholder="Write a reply..."
                ref={replyInputRef}
                size="sm"
                style={{ flex: 1, minWidth: 0 }}
                testId={testId !== undefined ? `${testId}-reply-input-${comment.id}` : undefined}
                value={state.replyDraft}
              />
            </FormFieldContext>
            <PressablePrimitive
              disabled={!canSubmitReply}
              onPress={() => {
                controller.submitReply(comment.id, onReply, replyToggleRef.current);
              }}
              style={styles.replySubmitButtonStyle}
              testId={testId !== undefined ? `${testId}-reply-submit-${comment.id}` : undefined}
              type="button"
            >
              <TextPrimitive as="span" style={styles.replySubmitTextStyle}>
                Post
              </TextPrimitive>
            </PressablePrimitive>
          </Box>
        ) : null}
      </SurfaceFrame>

      {hasReplies ? (
        <Box style={styles.repliesRowStyle}>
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
            style={styles.railButtonStyle}
            testId={testId !== undefined ? `${testId}-rail-${comment.id}` : undefined}
            type="button"
          >
            <Box style={styles.railLineStyle} />
          </PressablePrimitive>

          <Box style={styles.repliesColumnStyle}>
            {isCollapsed ? (
              <PressablePrimitive
                expandHitTarget
                onPress={() => {
                  onToggleCollapse(comment.id);
                }}
                style={styles.hiddenRepliesButtonStyle}
                testId={testId !== undefined ? `${testId}-hidden-replies-${comment.id}` : undefined}
                type="button"
              >
                <TextPrimitive as="span" style={styles.hiddenRepliesTextStyle}>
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
                <Box style={FoldStyleResolver.resolveInner(repliesCollapsible.isSettled)}>
                  <Box as="ul" style={styles.repliesListStyle}>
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
