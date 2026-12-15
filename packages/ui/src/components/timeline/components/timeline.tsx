import { useCallback, useMemo, useState } from "react";

import { useHaptics, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveTimelineTone } from "../utils/resolve-timeline-tone.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { TimelineItem } from "../types/timeline-item.js";
import type { TimelineProps } from "../types/timeline-props.js";
import type { TimelineStatus } from "../types/timeline-status.js";

const NODE_SIZE = 24;

function resolveNodeEmphasis(status: TimelineStatus): "solid" | "soft" | "outline" {
  if (status === "completed" || status === "error") {
    return "solid";
  }
  if (status === "active") {
    return "soft";
  }
  return "outline";
}

function renderNodeIcon(status: TimelineStatus, dotColor: string): ReactElement | null {
  if (status === "completed") {
    return <StructuralIcon name="check" size={12} />;
  }
  if (status === "error") {
    return <StructuralIcon name="alert-circle" size={12} />;
  }
  if (status === "active") {
    return <Box style={{ width: 8, height: 8, borderRadius: 9999, backgroundColor: dotColor }} />;
  }
  return null;
}

function buildInitialExpandedSet(items: readonly TimelineItem[]): ReadonlySet<string> {
  const initial = new Set<string>();
  for (const item of items) {
    if (item.defaultExpanded === true) {
      initial.add(item.id);
    }
  }
  return initial;
}

interface TimelineItemRowProps {
  readonly item: TimelineItem;
  readonly index: number;
  readonly isLast: boolean;
  readonly isHorizontal: boolean;
  readonly isExpanded: boolean;
  readonly detailsId: string;
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onToggle: (itemId: string) => void;
}

function TimelineItemRow(props: TimelineItemRowProps): ReactElement {
  const {
    item,
    index,
    isLast,
    isHorizontal,
    isExpanded,
    detailsId,
    reducedMotion,
    testId,
    onToggle,
  } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const fontFamily = config.typography.fontFamily.sans.join(", ");
  const staggerDelay = useStaggerDelay(index, {
    reducedMotion,
    durationScale: config.motion.durationScale,
  });

  const status: TimelineStatus = item.status ?? "upcoming";
  const tone = resolveTimelineTone(status, item.tone);
  const emphasis = resolveNodeEmphasis(status);
  const connectorColor =
    status === "completed" ? schemeTokens.ramps[tone].step9 : schemeTokens.borderSubtle;

  return (
    <Box
      ariaCurrent={status === "active" ? "step" : undefined}
      as="li"
      style={{
        display: "flex",
        flexDirection: isHorizontal ? "column" : "row",
        alignItems: "flex-start",
        gap: tokens.spacing["3"] ?? 12,
        flex: isHorizontal ? 1 : undefined,
        position: "relative",
        paddingBottom: !isHorizontal && !isLast ? (tokens.spacing["4"] ?? 16) : 0,
        paddingInlineEnd: isHorizontal && !isLast ? (tokens.spacing["4"] ?? 16) : 0,
        animation: reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-ease-enter) both",
        animationDelay: staggerDelay,
      }}
      testId={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
    >
      <Box
        style={{
          display: "flex",
          flexDirection: isHorizontal ? "row" : "column",
          alignItems: "center",
          width: isHorizontal ? "100%" : NODE_SIZE,
          flexShrink: 0,
        }}
      >
        <Box style={{ position: "relative", display: "inline-flex", flexShrink: 0 }}>
          {status === "active" && !reducedMotion ? (
            <Box
              ariaHidden
              style={{
                position: "absolute",
                inset: -3,
                borderRadius: tokens.radii.full,
                borderWidth: 2,
                borderStyle: "solid",
                borderColor: schemeTokens.ramps[tone].step9,
                pointerEvents: "none",
                animation: "vx-pulse-ring 1.6s var(--vx-motion-ease-standard) infinite",
              }}
            />
          ) : null}
          <SurfaceFrame
            as="span"
            emphasis={emphasis}
            radius={tokens.radii.full}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: NODE_SIZE,
              height: NODE_SIZE,
              flexShrink: 0,
              boxSizing: "border-box",
            }}
            tier="base"
            tone={tone}
          >
            {renderNodeIcon(status, schemeTokens.ramps[tone].step9)}
          </SurfaceFrame>
        </Box>

        {!isLast ? (
          <Box
            ariaHidden
            style={
              isHorizontal
                ? {
                    flex: 1,
                    height: 2,
                    minWidth: 20,
                    marginInlineStart: tokens.spacing["2"] ?? 8,
                    backgroundColor: connectorColor,
                    borderRadius: tokens.radii.full,
                  }
                : {
                    width: 2,
                    minHeight: 24,
                    flex: 1,
                    marginTop: tokens.spacing["1.5"] ?? 6,
                    backgroundColor: connectorColor,
                    borderRadius: tokens.radii.full,
                  }
            }
          />
        ) : null}
      </Box>

      <Box
        style={{
          display: "flex",
          flexDirection: "column",
          gap: tokens.spacing["1"] ?? 4,
          flex: 1,
          minWidth: 0,
        }}
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: tokens.spacing["2"] ?? 8,
            flexWrap: "wrap",
          }}
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${tokens.typography.sm.lineHeight}px`,
              fontWeight: resolveFontWeight(
                status === "active"
                  ? config.typography.weights.semibold
                  : config.typography.weights.medium,
              ),
              color:
                status === "error" ? schemeTokens.ramps.danger.step11 : schemeTokens.foreground,
            }}
          >
            {item.title}
          </TextPrimitive>

          {item.timestamp !== undefined ? (
            <TextPrimitive
              as="span"
              style={{
                fontFamily,
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${tokens.typography.xs.lineHeight}px`,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {item.timestamp}
            </TextPrimitive>
          ) : null}
        </Box>

        {item.description !== undefined ? (
          <TextPrimitive
            as="p"
            style={{
              margin: 0,
              fontFamily,
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${tokens.typography.sm.lineHeight}px`,
              color: schemeTokens.foregroundMuted,
            }}
          >
            {item.description}
          </TextPrimitive>
        ) : null}

        {item.details !== undefined ? (
          <Box style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <PressablePrimitive
              ariaControls={detailsId}
              ariaExpanded={isExpanded}
              onPress={() => {
                onToggle(item.id);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: 0,
                margin: 0,
                borderWidth: 0,
                backgroundColor: "transparent",
                color: schemeTokens.ramps.brand.step11,
                fontFamily,
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                alignSelf: "flex-start",
              }}
              testId={testId !== undefined ? `${testId}-toggle-${item.id}` : undefined}
              type="button"
            >
              <TextPrimitive as="span">
                {isExpanded ? "Hide details" : "Show details"}
              </TextPrimitive>
              <Box
                ariaHidden
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                  transition: reducedMotion
                    ? undefined
                    : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                }}
              >
                <StructuralIcon name="chevron-down" size={12} />
              </Box>
            </PressablePrimitive>

            {isExpanded ? (
              <Box
                id={detailsId}
                style={{
                  padding: tokens.spacing["2.5"] ?? 10,
                  borderRadius: tokens.radii.md,
                  backgroundColor: schemeTokens.ramps.neutral.step2,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: schemeTokens.borderSubtle,
                  animation: reducedMotion
                    ? undefined
                    : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
                }}
                testId={testId !== undefined ? `${testId}-details-${item.id}` : undefined}
              >
                {item.details}
              </Box>
            ) : null}
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}

export function Timeline(props: TimelineProps): ReactElement {
  const { items, orientation = "vertical", ariaLabel, id, testId, style, ref } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(() =>
    buildInitialExpandedSet(items),
  );

  const isHorizontal = orientation === "horizontal";
  const fontFamily = config.typography.fontFamily.sans.join(", ");

  const toggleItem = useCallback(
    (itemId: string): void => {
      setExpandedIds((current) => {
        const next = new Set(current);
        if (next.has(itemId)) {
          next.delete(itemId);
        } else {
          next.add(itemId);
        }
        return next;
      });
      haptics.trigger("selection");
    },
    [haptics],
  );

  const listStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: isHorizontal ? "row" : "column",
      alignItems: isHorizontal ? "flex-start" : "stretch",
      gap: 0,
      margin: 0,
      padding: 0,
      fontFamily,
      color: schemeTokens.foreground,
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [isHorizontal, fontFamily, schemeTokens.foreground, style]);

  return (
    <Box
      ariaLabel={ariaLabel ?? "Timeline"}
      as="ol"
      id={id}
      ref={ref}
      role="list"
      style={listStyle}
      testId={testId}
    >
      {items.map((item, index) => (
        <TimelineItemRow
          detailsId={`${id ?? "voloux-timeline"}-details-${item.id}`}
          index={index}
          isExpanded={expandedIds.has(item.id)}
          isHorizontal={isHorizontal}
          isLast={index === items.length - 1}
          item={item}
          key={item.id}
          onToggle={toggleItem}
          reducedMotion={reducedMotion}
          testId={testId}
        />
      ))}
    </Box>
  );
}
