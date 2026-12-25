import { useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import {
  useAnimationPaused,
  useCollapsible,
  usePresence,
  useReducedMotion,
} from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive, useClipboard } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { FoldStyleResolver } from "../../../shared/index.js";
import { StreamingMessageController } from "../controllers/streaming_message_controller.js";
import { StreamingMessageStyleResolver } from "../styles/streaming_message_style_resolver.js";
import { resolveToolStatusLabel } from "../utils/resolve_tool_status_label.js";

import type { ReactElement } from "react";

import type { StreamingMessageProps } from "../types/streaming_message_props.js";
import type { StreamingMessageState } from "../types/streaming_message_state.js";

export function StreamingMessage(props: StreamingMessageProps): ReactElement {
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const { copied, copy } = useClipboard();
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const streaming = props.streaming === true;
  const cursorRef = useRef<unknown>(null);
  const cursorPaused = useAnimationPaused(
    cursorRef,
    streaming && config.motion.pauseOffscreenAnimations,
  );
  const citations = props.citations ?? [];
  const toolCalls = props.toolCalls ?? [];

  const [state, controller] = useMvcController<StreamingMessageState, StreamingMessageController>(
    () =>
      new StreamingMessageController({
        content: props.content,
        streaming,
        defaultReasoningExpanded: props.defaultReasoningExpanded === true,
        flushSize: props.flushSize ?? 32,
        reducedMotion,
      }),
    (activeController) => {
      activeController.syncOptions({
        content: props.content,
        streaming,
        defaultReasoningExpanded: props.defaultReasoningExpanded === true,
        flushSize: props.flushSize ?? 32,
        reducedMotion,
      });
    },
  );

  const hasReasoning = props.reasoning !== undefined && props.reasoning.length > 0;
  const reasoningCollapsible = useCollapsible({ open: state.reasoningExpanded, durationMs: 200 });
  const actionsPresence = usePresence(!state.streaming, {
    exitDurationMs: 140,
    reducedMotion: state.reducedMotion,
  });

  const styles = useMemo(
    () =>
      StreamingMessageStyleResolver.resolve({
        tokens,
        config,
        scheme,
        state,
        reasoningExpanded: reasoningCollapsible.isExpanded,
        reasoningTransition: reasoningCollapsible.containerStyle.transition,
        actionsEntered: actionsPresence.phase === "entered",
        style: props.style,
      }),
    [
      tokens,
      config,
      scheme,
      state,
      reasoningCollapsible.isExpanded,
      reasoningCollapsible.containerStyle.transition,
      actionsPresence.phase,
      props.style,
    ],
  );

  return (
    <SurfaceFrame
      emphasis="ghost"
      id={props.id}
      radius={tokens.radii.lg}
      style={styles.frameStyle}
      testID={props.testId}
      tier="base"
    >
      {hasReasoning ? (
        <Box style={styles.reasoningCardStyle}>
          <PressablePrimitive
            ariaExpanded={state.reasoningExpanded}
            expandHitTarget
            onPress={() => {
              controller.toggleReasoning();
            }}
            style={styles.reasoningToggleStyle}
            testId={props.testId !== undefined ? `${props.testId}-reasoning-toggle` : undefined}
            type="button"
          >
            <TextPrimitive as="span" style={styles.reasoningLabelStyle}>
              {state.streaming ? "Reasoning..." : "Reasoning"}
            </TextPrimitive>
            <Box ariaHidden as="span" style={styles.reasoningChevronStyle}>
              <Icon color={styles.mutedColor} name="chevron-down" size="sm" />
            </Box>
          </PressablePrimitive>
          {reasoningCollapsible.isMounted ? (
            <Box style={styles.reasoningGridStyle}>
              <Box style={FoldStyleResolver.resolveInner(reasoningCollapsible.isSettled)}>
                <TextPrimitive
                  as="p"
                  style={styles.reasoningBodyStyle}
                  testId={props.testId !== undefined ? `${props.testId}-reasoning-body` : undefined}
                >
                  {props.reasoning}
                </TextPrimitive>
              </Box>
            </Box>
          ) : null}
        </Box>
      ) : null}

      {toolCalls.length > 0 ? (
        <Box
          style={styles.toolsRowStyle}
          testId={props.testId !== undefined ? `${props.testId}-tools` : undefined}
        >
          {toolCalls.map((tool) => {
            const toolStyles = StreamingMessageStyleResolver.resolveToolStyles({
              tokens,
              config,
              scheme,
              status: tool.status,
              reducedMotion: state.reducedMotion,
            });
            let toolIconName: "arrow-clockwise" | "check-lg" | "exclamation-circle" =
              "exclamation-circle";
            if (tool.status === "running") {
              toolIconName = "arrow-clockwise";
            } else if (tool.status === "complete") {
              toolIconName = "check-lg";
            }
            return (
              <Box
                key={tool.id}
                style={toolStyles.pillStyle}
                testId={props.testId !== undefined ? `${props.testId}-tool-${tool.id}` : undefined}
              >
                <Box ariaHidden key={`${tool.id}-${tool.status}`} style={toolStyles.iconWrapStyle}>
                  <Icon color={toolStyles.statusColor} name={toolIconName} size="xs" />
                </Box>
                <TextPrimitive as="span" style={toolStyles.nameStyle}>
                  {tool.name}
                </TextPrimitive>
                <TextPrimitive as="span" style={toolStyles.statusTextStyle}>
                  {resolveToolStatusLabel(tool.status)}
                </TextPrimitive>
              </Box>
            );
          })}
        </Box>
      ) : null}

      <Box
        ariaBusy={state.streaming}
        ariaLabel={props.ariaLabel}
        ariaLive="polite"
        style={styles.contentBoxStyle}
        testId={props.testId !== undefined ? `${props.testId}-content` : undefined}
      >
        <TextPrimitive as="span" style={styles.contentTextStyle}>
          {state.committed}
          {state.streaming ? (
            <Box
              ariaHidden
              as="span"
              ref={cursorRef}
              style={{
                ...styles.cursorStyle,
                animationPlayState: cursorPaused ? "paused" : undefined,
              }}
              testId={props.testId !== undefined ? `${props.testId}-cursor` : undefined}
            />
          ) : null}
        </TextPrimitive>
      </Box>

      {citations.length > 0 ? (
        <Box
          style={styles.citationsRowStyle}
          testId={props.testId !== undefined ? `${props.testId}-citations` : undefined}
        >
          {citations.map((citation) => (
            <PressablePrimitive
              ariaLabel={
                citation.title !== undefined ? `${citation.label} ${citation.title}` : undefined
              }
              href={props.onCitationClick === undefined ? citation.url : undefined}
              key={citation.id}
              onPress={() => {
                props.onCitationClick?.(citation);
              }}
              rel={
                props.onCitationClick === undefined && citation.url !== undefined
                  ? "noopener noreferrer"
                  : undefined
              }
              style={styles.citationButtonStyle}
              target={
                props.onCitationClick === undefined && citation.url !== undefined
                  ? "_blank"
                  : undefined
              }
              testId={
                props.testId !== undefined ? `${props.testId}-citation-${citation.id}` : undefined
              }
              type="button"
            >
              <TextPrimitive as="span" style={styles.citationLabelStyle}>
                {citation.label}
              </TextPrimitive>
            </PressablePrimitive>
          ))}
        </Box>
      ) : null}

      {actionsPresence.isMounted ? (
        <Box
          style={styles.actionsBarStyle}
          testId={props.testId !== undefined ? `${props.testId}-actions` : undefined}
        >
          <PressablePrimitive
            ariaLabel={copied ? "Copied message" : "Copy message"}
            expandHitTarget
            onBlur={() => {
              controller.setFocusedAction(null);
            }}
            onFocus={() => {
              controller.setFocusedAction(focusModality.shouldShowFocusRing() ? "copy" : null);
            }}
            onHoverIn={() => {
              controller.setHoveredAction("copy");
            }}
            onHoverOut={() => {
              controller.setHoveredAction(null);
            }}
            onPress={() => {
              controller.copyContent(copy, props.onCopy);
            }}
            style={styles.copyButtonStyle}
            testId={props.testId !== undefined ? `${props.testId}-copy` : undefined}
            type="button"
          >
            <Icon color={styles.mutedColor} name={copied ? "check-lg" : "copy"} size="xs" />
            <TextPrimitive as="span" style={styles.actionTextStyle}>
              {copied ? messages.copied : messages.copy}
            </TextPrimitive>
          </PressablePrimitive>

          {props.onRegenerate !== undefined ? (
            <PressablePrimitive
              ariaLabel="Regenerate response"
              onBlur={() => {
                controller.setFocusedAction(null);
              }}
              onFocus={() => {
                controller.setFocusedAction(
                  focusModality.shouldShowFocusRing() ? "regenerate" : null,
                );
              }}
              onHoverIn={() => {
                controller.setHoveredAction("regenerate");
              }}
              onHoverOut={() => {
                controller.setHoveredAction(null);
              }}
              onPress={props.onRegenerate}
              style={styles.regenerateButtonStyle}
              testId={props.testId !== undefined ? `${props.testId}-regenerate` : undefined}
              type="button"
            >
              <Icon color={styles.mutedColor} name="arrow-clockwise" size="xs" />
              <TextPrimitive as="span" style={styles.actionTextStyle}>
                Regenerate
              </TextPrimitive>
            </PressablePrimitive>
          ) : null}

          {props.onFeedback !== undefined ? (
            <Box style={styles.feedbackGroupStyle}>
              <PressablePrimitive
                ariaLabel="Helpful response"
                ariaPressed={state.selectedFeedback === "positive"}
                onBlur={() => {
                  controller.setFocusedAction(null);
                }}
                onFocus={() => {
                  controller.setFocusedAction(
                    focusModality.shouldShowFocusRing() ? "positive" : null,
                  );
                }}
                onHoverIn={() => {
                  controller.setHoveredAction("positive");
                }}
                onHoverOut={() => {
                  controller.setHoveredAction(null);
                }}
                onPress={() => {
                  controller.submitFeedback("positive", props.onFeedback);
                }}
                style={styles.positiveButtonStyle}
                testId={
                  props.testId !== undefined ? `${props.testId}-feedback-positive` : undefined
                }
                type="button"
              >
                <Icon color={styles.positiveIconColor} name="hand-thumbs-up" size="xs" />
                <TextPrimitive as="span" style={styles.positiveTextStyle}>
                  Helpful
                </TextPrimitive>
              </PressablePrimitive>
              <PressablePrimitive
                ariaLabel="Unhelpful response"
                ariaPressed={state.selectedFeedback === "negative"}
                onBlur={() => {
                  controller.setFocusedAction(null);
                }}
                onFocus={() => {
                  controller.setFocusedAction(
                    focusModality.shouldShowFocusRing() ? "negative" : null,
                  );
                }}
                onHoverIn={() => {
                  controller.setHoveredAction("negative");
                }}
                onHoverOut={() => {
                  controller.setHoveredAction(null);
                }}
                onPress={() => {
                  controller.submitFeedback("negative", props.onFeedback);
                }}
                style={styles.negativeButtonStyle}
                testId={
                  props.testId !== undefined ? `${props.testId}-feedback-negative` : undefined
                }
                type="button"
              >
                <Icon color={styles.negativeIconColor} name="hand-thumbs-down" size="xs" />
                <TextPrimitive as="span" style={styles.negativeTextStyle}>
                  Needs work
                </TextPrimitive>
              </PressablePrimitive>
            </Box>
          ) : null}
        </Box>
      ) : null}
    </SurfaceFrame>
  );
}
