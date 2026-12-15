import { useCallback, useMemo, useState } from "react";

import { createStreamingBuffer } from "@voloux/core";
import { useCollapsible, usePresence, useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextPrimitive,
  useClipboard,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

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
  const sansFont = config.typography.fontFamily.sans.join(", ");
  const monoFont = config.typography.fontFamily.mono.join(", ");
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const { copied, copy } = useClipboard();

  const [reasoningExpanded, setReasoningExpanded] = useState(
    props.defaultReasoningExpanded === true,
  );
  const [selectedFeedback, setSelectedFeedback] = useState<StreamingFeedback | null>(null);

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
      await copy(renderedContent);
      props.onCopy?.(renderedContent);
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

  return (
    <SurfaceFrame
      emphasis="outline"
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
            <StructuralIcon
              color={schemeTokens.foregroundMuted}
              name={reasoningExpanded ? "chevron-up" : "chevron-down"}
              size={14}
              strokeWidth={config.icons.strokeWidth}
            />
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
                    <StructuralIcon
                      color={statusColor}
                      name="refresh"
                      size={12}
                      strokeWidth={config.icons.strokeWidth}
                    />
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
                    <StructuralIcon
                      color={statusColor}
                      name={tool.status === "complete" ? "check" : "alert-circle"}
                      size={12}
                      strokeWidth={config.icons.strokeWidth}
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
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "baseline",
          gap: tokens.spacing["1"] ?? 4,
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
        </TextPrimitive>
        {streaming ? (
          <Box
            ariaHidden
            style={{
              display: "inline-block",
              width: 8,
              height: 14,
              borderRadius: 2,
              backgroundColor: schemeTokens.ramps.brand.step9,
              animation: reducedMotion
                ? undefined
                : "vx-pulse-soft 1.2s var(--vx-motion-ease-standard) infinite",
            }}
            testId={props.testId !== undefined ? `${props.testId}-cursor` : undefined}
          />
        ) : null}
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
              ariaLabel={citation.title ?? citation.label}
              onPress={() => {
                props.onCitationClick?.(citation);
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
            onPress={handleCopy}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: tokens.spacing["1"] ?? 4,
              paddingInline: tokens.spacing["2"] ?? 8,
              paddingBlock: tokens.spacing["1"] ?? 4,
              borderRadius: tokens.radii.sm,
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.borderSubtle,
              backgroundColor: "transparent",
              cursor: "pointer",
            }}
            testId={props.testId !== undefined ? `${props.testId}-copy` : undefined}
            type="button"
          >
            <StructuralIcon
              color={schemeTokens.foregroundMuted}
              name={copied ? "check" : "copy"}
              size={12}
              strokeWidth={config.icons.strokeWidth}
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
              onPress={props.onRegenerate}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: tokens.spacing["1"] ?? 4,
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderRadius: tokens.radii.sm,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderSubtle,
                backgroundColor: "transparent",
                cursor: "pointer",
              }}
              testId={props.testId !== undefined ? `${props.testId}-regenerate` : undefined}
              type="button"
            >
              <StructuralIcon
                color={schemeTokens.foregroundMuted}
                name="refresh"
                size={12}
                strokeWidth={config.icons.strokeWidth}
              />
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
                onPress={() => {
                  handleFeedback("positive");
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor:
                    selectedFeedback === "positive"
                      ? schemeTokens.ramps.success.step7
                      : schemeTokens.borderSubtle,
                  backgroundColor:
                    selectedFeedback === "positive"
                      ? schemeTokens.ramps.success.step3
                      : "transparent",
                  cursor: "pointer",
                }}
                testId={
                  props.testId !== undefined ? `${props.testId}-feedback-positive` : undefined
                }
                type="button"
              >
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
                onPress={() => {
                  handleFeedback("negative");
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor:
                    selectedFeedback === "negative"
                      ? schemeTokens.ramps.danger.step7
                      : schemeTokens.borderSubtle,
                  backgroundColor:
                    selectedFeedback === "negative"
                      ? schemeTokens.ramps.danger.step3
                      : "transparent",
                  cursor: "pointer",
                }}
                testId={
                  props.testId !== undefined ? `${props.testId}-feedback-negative` : undefined
                }
                type="button"
              >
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
