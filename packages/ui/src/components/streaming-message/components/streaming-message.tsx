import { useCallback, useMemo, useState } from "react";

import { createStreamingBuffer } from "@voloux/ui/core";
import { useCollapsible, usePresence, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive, useClipboard } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { StreamingFeedback } from "../types/streaming-feedback.js";
import type { StreamingMessageProps } from "../types/streaming-message-props.js";
import type { StreamingToolCall } from "../types/streaming-tool-call.js";

function resolveToolStatusLabel(status: StreamingToolCall["status"]): string {
  switch (status) {
    case "running": {
      return "Running";
    }
    case "complete": {
      return "Done";
    }
    case "error": {
      return "Error";
    }
  }
}

export function StreamingMessage(props: StreamingMessageProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const monoFont = config.typography.fontFamily.mono.join(", ");
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const { copied, copy } = useClipboard();
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  const [reasoningExpanded, setReasoningExpanded] = useState(
    props.defaultReasoningExpanded === true,
  );
  const [selectedFeedback, setSelectedFeedback] = useState<StreamingFeedback | null>(null);
  const [hoveredAction, setHoveredAction] = useState<string | null>(null);
  const [focusedAction, setFocusedAction] = useState<string | null>(null);

  const streaming = props.streaming === true;
  const citations = props.citations ?? [];
  const toolCalls = props.toolCalls ?? [];

  const renderedContent = useMemo(() => {
    const buffer = createStreamingBuffer({ defaultFlushSize: props.flushSize ?? 32 });
    buffer.append(props.content);
    if (!streaming) {
      buffer.markComplete();
    }
    return buffer.flushAll();
  }, [props.content, props.flushSize, streaming]);

  const handleToggleReasoning = useCallback((): void => {
    setReasoningExpanded((previous) => !previous);
  }, []);

  const handleCopy = useCallback((): void => {
    const runCopy = async (): Promise<void> => {
      // Only report a copy that actually reached the clipboard (permission denied, insecure
      // context and unsupported browsers all resolve to false).
      const didCopy = await copy(renderedContent);
      if (didCopy) {
        props.onCopy?.(renderedContent);
      }
    };
    void runCopy();
  }, [copy, props, renderedContent]);

  const handleFeedback = useCallback(
    (feedback: StreamingFeedback): void => {
      setSelectedFeedback(feedback);
      props.onFeedback?.(feedback);
    },
    [props],
  );

  const hasReasoning = props.reasoning !== undefined && props.reasoning.length > 0;
  const reasoningCollapsible = useCollapsible({ open: reasoningExpanded, durationMs: 200 });
  const actionsPresence = usePresence(!streaming, { exitDurationMs: 140, reducedMotion });

  let positiveBg = "transparent";
  if (selectedFeedback === "positive") {
    positiveBg = schemeTokens.ramps.success.step3;
  } else if (hoveredAction === "positive") {
    positiveBg = schemeTokens.ramps.neutral.step3;
  }

  let negativeBg = "transparent";
  if (selectedFeedback === "negative") {
    negativeBg = schemeTokens.ramps.danger.step3;
  } else if (hoveredAction === "negative") {
    negativeBg = schemeTokens.ramps.neutral.step3;
  }

  return (
    <SurfaceFrame
      emphasis="ghost"
      id={props.id}
      radius={tokens.radii.lg}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["3"] ?? 12,
        padding: tokens.spacing["4"] ?? 16,
        width: "100%",
        boxSizing: "border-box",
        ...props.style,
      }}
      testID={props.testId}
      tier="base"
    >
      {hasReasoning ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "column",
            gap: tokens.spacing["2"] ?? 8,
            padding: tokens.spacing["2"] ?? 8,
            borderRadius: tokens.radii.md,
            backgroundColor: schemeTokens.ramps.neutral.step2,
          }}
        >
          <PressablePrimitive
            ariaExpanded={reasoningExpanded}
            onPress={handleToggleReasoning}
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderWidth: 0,
              backgroundColor: "transparent",
              padding: 0,
              cursor: "pointer",
            }}
            testId={props.testId !== undefined ? `${props.testId}-reasoning-toggle` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: sansFont,
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: resolveFontWeight(config.typography.weights.semibold),
                color: schemeTokens.foregroundMuted,
              }}
            >
              {streaming ? "Reasoning..." : "Reasoning"}
            </TextPrimitive>
            <Box
              ariaHidden
              as="span"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                transform: reasoningExpanded ? "rotate(180deg)" : "rotate(0deg)",
                transition: reducedMotion
                  ? undefined
                  : "transform var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
            >
              <Icon color={schemeTokens.foregroundMuted} name="chevron-down" size={14} />
            </Box>
          </PressablePrimitive>
          {reasoningCollapsible.isMounted ? (
            <Box
              style={{
                display: "grid",
                gridTemplateRows: reasoningCollapsible.isExpanded ? "1fr" : "0fr",
                opacity: reasoningCollapsible.isExpanded ? 1 : 0,
                transition: reasoningCollapsible.containerStyle.transition,
              }}
            >
              <Box style={{ overflow: "hidden", minHeight: 0 }}>
                <TextPrimitive
                  as="p"
                  style={{
                    margin: 0,
                    fontFamily: sansFont,
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                    color: schemeTokens.foregroundMuted,
                    whiteSpace: "pre-wrap",
                  }}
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
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing["2"] ?? 8,
          }}
          testId={props.testId !== undefined ? `${props.testId}-tools` : undefined}
        >
          {toolCalls.map((tool) => {
            let statusColor = schemeTokens.ramps.brand.step11;
            let statusBg = schemeTokens.ramps.brand.step3;
            if (tool.status === "complete") {
              statusColor = schemeTokens.ramps.success.step11;
              statusBg = schemeTokens.ramps.success.step3;
            } else if (tool.status === "error") {
              statusColor = schemeTokens.ramps.danger.step11;
              statusBg = schemeTokens.ramps.danger.step3;
            }

            return (
              <Box
                key={tool.id}
                style={{
                  display: "inline-flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["2"] ?? 8,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.sm,
                  backgroundColor: statusBg,
                }}
                testId={props.testId !== undefined ? `${props.testId}-tool-${tool.id}` : undefined}
              >
                {tool.status === "running" ? (
                  <Box
                    ariaHidden
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      animation: reducedMotion ? undefined : "vx-spin 1s linear infinite",
                    }}
                  >
                    <Icon color={statusColor} name="arrow-clockwise" size={12} />
                  </Box>
                ) : (
                  <Box
                    ariaHidden
                    key={`${tool.id}-${tool.status}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      animation: reducedMotion
                        ? undefined
                        : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                    }}
                  >
                    <Icon
                      color={statusColor}
                      name={tool.status === "complete" ? "check-lg" : "exclamation-circle"}
                      size={12}
                    />
                  </Box>
                )}
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: monoFont,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    color: statusColor,
                  }}
                >
                  {tool.name}
                </TextPrimitive>
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: sansFont,
                    fontSize: tokens.typography.xs.fontSize,
                    color: statusColor,
                  }}
                >
                  {resolveToolStatusLabel(tool.status)}
                </TextPrimitive>
              </Box>
            );
          })}
        </Box>
      ) : null}

      <Box
        ariaBusy={streaming}
        ariaLabel={props.ariaLabel}
        ariaLive="polite"
        style={{
          display: "block",
          animation: reducedMotion
            ? undefined
            : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
        }}
        testId={props.testId !== undefined ? `${props.testId}-content` : undefined}
      >
        <TextPrimitive
          as="span"
          style={{
            fontFamily: sansFont,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
            color: schemeTokens.foreground,
            whiteSpace: "pre-wrap",
          }}
        >
          {renderedContent}
          {streaming ? (
            <Box
              ariaHidden
              as="span"
              style={{
                display: "inline-block",
                width: 2,
                height: "1.05em",
                verticalAlign: "-0.14em",
                marginInlineStart: 2,
                borderRadius: 1,
                backgroundColor: schemeTokens.ramps.brand.step9,
                animation: reducedMotion
                  ? undefined
                  : "vx-pulse-soft 1.1s var(--vx-motion-ease-standard) infinite",
              }}
              testId={props.testId !== undefined ? `${props.testId}-cursor` : undefined}
            />
          ) : null}
        </TextPrimitive>
      </Box>

      {citations.length > 0 ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing["2"] ?? 8,
          }}
          testId={props.testId !== undefined ? `${props.testId}-citations` : undefined}
        >
          {citations.map((citation) => (
            <PressablePrimitive
              key={citation.id}
              // The accessible name keeps the visible label so voice-control users can target
              // "[1]", and adds the source title for context.
              ariaLabel={
                citation.title !== undefined ? `${citation.label} ${citation.title}` : undefined
              }
              // Without a click handler the citation would be a dead button; fall back to a real
              // link to its source.
              href={props.onCitationClick === undefined ? citation.url : undefined}
              onPress={() => {
                props.onCitationClick?.(citation);
              }}
              rel={
                props.onCitationClick === undefined && citation.url !== undefined
                  ? "noopener noreferrer"
                  : undefined
              }
              target={
                props.onCitationClick === undefined && citation.url !== undefined
                  ? "_blank"
                  : undefined
              }
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: tokens.spacing["1"] ?? 4,
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: 2,
                borderRadius: tokens.radii.full,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.ramps.brand.step7,
                backgroundColor: schemeTokens.ramps.brand.step3,
                cursor: "pointer",
              }}
              testId={
                props.testId !== undefined ? `${props.testId}-citation-${citation.id}` : undefined
              }
              type="button"
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: sansFont,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  color: schemeTokens.ramps.brand.step11,
                }}
              >
                {citation.label}
              </TextPrimitive>
            </PressablePrimitive>
          ))}
        </Box>
      ) : null}

      {actionsPresence.isMounted ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["2"] ?? 8,
            paddingTop: tokens.spacing["2"] ?? 8,
            borderWidth: 0,
            borderTopWidth: 1,
            borderStyle: "solid",
            borderTopColor: schemeTokens.borderSubtle,
            opacity: actionsPresence.phase === "entered" ? 1 : 0,
            transform:
              actionsPresence.phase === "entered"
                ? "translate3d(0, 0, 0)"
                : "translate3d(0, 4px, 0)",
            transition: reducedMotion
              ? undefined
              : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          testId={props.testId !== undefined ? `${props.testId}-actions` : undefined}
        >
          <PressablePrimitive
            ariaLabel={copied ? "Copied message" : "Copy message"}
            onBlur={() => {
              setFocusedAction(null);
            }}
            onFocus={() => {
              setFocusedAction(focusModality.shouldShowFocusRing() ? "copy" : null);
            }}
            onHoverIn={() => {
              setHoveredAction("copy");
            }}
            onHoverOut={() => {
              setHoveredAction(null);
            }}
            onPress={handleCopy}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: tokens.spacing["1"] ?? 4,
              paddingInline: tokens.spacing["2"] ?? 8,
              paddingBlock: tokens.spacing["1"] ?? 4,
              borderRadius: tokens.radii.sm,
              borderWidth: 0,
              backgroundColor:
                hoveredAction === "copy" ? schemeTokens.ramps.neutral.step3 : "transparent",
              outlineStyle: "none",
              boxShadow: focusedAction === "copy" ? focusRingShadow : undefined,
              cursor: "pointer",
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-copy` : undefined}
            type="button"
          >
            <Icon
              color={schemeTokens.foregroundMuted}
              name={copied ? "check-lg" : "copy"}
              size={12}
            />
            <TextPrimitive
              as="span"
              style={{
                fontFamily: sansFont,
                fontSize: tokens.typography.xs.fontSize,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {copied ? "Copied" : "Copy"}
            </TextPrimitive>
          </PressablePrimitive>

          {props.onRegenerate !== undefined ? (
            <PressablePrimitive
              ariaLabel="Regenerate response"
              onBlur={() => {
                setFocusedAction(null);
              }}
              onFocus={() => {
                setFocusedAction(focusModality.shouldShowFocusRing() ? "regenerate" : null);
              }}
              onHoverIn={() => {
                setHoveredAction("regenerate");
              }}
              onHoverOut={() => {
                setHoveredAction(null);
              }}
              onPress={props.onRegenerate}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: tokens.spacing["1"] ?? 4,
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderRadius: tokens.radii.sm,
                borderWidth: 0,
                backgroundColor:
                  hoveredAction === "regenerate" ? schemeTokens.ramps.neutral.step3 : "transparent",
                outlineStyle: "none",
                boxShadow: focusedAction === "regenerate" ? focusRingShadow : undefined,
                cursor: "pointer",
                transition: reducedMotion
                  ? undefined
                  : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
              testId={props.testId !== undefined ? `${props.testId}-regenerate` : undefined}
              type="button"
            >
              <Icon color={schemeTokens.foregroundMuted} name="arrow-clockwise" size={12} />
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: sansFont,
                  fontSize: tokens.typography.xs.fontSize,
                  color: schemeTokens.foregroundMuted,
                }}
              >
                Regenerate
              </TextPrimitive>
            </PressablePrimitive>
          ) : null}

          {props.onFeedback !== undefined ? (
            <Box
              style={{
                display: "inline-flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["1"] ?? 4,
              }}
            >
              <PressablePrimitive
                ariaLabel="Helpful response"
                ariaPressed={selectedFeedback === "positive"}
                onBlur={() => {
                  setFocusedAction(null);
                }}
                onFocus={() => {
                  setFocusedAction(focusModality.shouldShowFocusRing() ? "positive" : null);
                }}
                onHoverIn={() => {
                  setHoveredAction("positive");
                }}
                onHoverOut={() => {
                  setHoveredAction(null);
                }}
                onPress={() => {
                  handleFeedback("positive");
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: tokens.spacing["1"] ?? 4,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor: positiveBg,
                  outlineStyle: "none",
                  boxShadow: focusedAction === "positive" ? focusRingShadow : undefined,
                  cursor: "pointer",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={
                  props.testId !== undefined ? `${props.testId}-feedback-positive` : undefined
                }
                type="button"
              >
                <Icon
                  color={
                    selectedFeedback === "positive"
                      ? schemeTokens.ramps.success.step11
                      : schemeTokens.foregroundMuted
                  }
                  name="hand-thumbs-up"
                  size={12}
                />
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: sansFont,
                    fontSize: tokens.typography.xs.fontSize,
                    color:
                      selectedFeedback === "positive"
                        ? schemeTokens.ramps.success.step11
                        : schemeTokens.foregroundMuted,
                  }}
                >
                  Helpful
                </TextPrimitive>
              </PressablePrimitive>
              <PressablePrimitive
                ariaLabel="Unhelpful response"
                ariaPressed={selectedFeedback === "negative"}
                onBlur={() => {
                  setFocusedAction(null);
                }}
                onFocus={() => {
                  setFocusedAction(focusModality.shouldShowFocusRing() ? "negative" : null);
                }}
                onHoverIn={() => {
                  setHoveredAction("negative");
                }}
                onHoverOut={() => {
                  setHoveredAction(null);
                }}
                onPress={() => {
                  handleFeedback("negative");
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: tokens.spacing["1"] ?? 4,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor: negativeBg,
                  outlineStyle: "none",
                  boxShadow: focusedAction === "negative" ? focusRingShadow : undefined,
                  cursor: "pointer",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={
                  props.testId !== undefined ? `${props.testId}-feedback-negative` : undefined
                }
                type="button"
              >
                <Icon
                  color={
                    selectedFeedback === "negative"
                      ? schemeTokens.ramps.danger.step11
                      : schemeTokens.foregroundMuted
                  }
                  name="hand-thumbs-down"
                  size={12}
                />
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: sansFont,
                    fontSize: tokens.typography.xs.fontSize,
                    color:
                      selectedFeedback === "negative"
                        ? schemeTokens.ramps.danger.step11
                        : schemeTokens.foregroundMuted,
                  }}
                >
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
