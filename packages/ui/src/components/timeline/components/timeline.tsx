import { useCallback, useId, useMemo, useState } from "react";

import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveTimelineTone } from "../utils/resolve-timeline-tone.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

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

/** Text alternative for the statuses that are otherwise conveyed by colour and icon only. */
function resolveNodeStatusLabel(status: TimelineStatus): string | undefined {
  if (status === "completed") {
    return "Completed";
  }
  if (status === "error") {
    return "Error";
  }
  return undefined;
}

function renderNodeIcon(
  status: TimelineStatus,
  dotColor: string,
  dotRadius: number,
): ReactElement | null {
  if (status === "completed") {
    return <Icon name="check-lg" size={12} />;
  }
  if (status === "error") {
    return <Icon name="exclamation-circle" size={12} />;
  }
  if (status === "active") {
    return (
      <Box
        as="span"
        style={{ width: 8, height: 8, borderRadius: dotRadius, backgroundColor: dotColor }}
      />
    );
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
  readonly isLast: boolean;
  readonly isHorizontal: boolean;
  readonly isExpanded: boolean;
  readonly detailsId: string;
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onToggle: (itemId: string) => void;
}

function TimelineItemRow(props: TimelineItemRowProps): ReactElement {
  const { item, isLast, isHorizontal, isExpanded, detailsId, reducedMotion, testId, onToggle } =
    props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  // Height animation is a layout transition: brands can switch those off on their own.
  const animateLayout = config.motion.layoutTransitions && !reducedMotion;
  const detailsCollapsible = useCollapsible({
    open: isExpanded,
    durationMs: animateLayout ? undefined : 0,
  });

  const status: TimelineStatus = item.status ?? "upcoming";
  const tone = resolveTimelineTone(status, item.tone);
  const emphasis = resolveNodeEmphasis(status);
  const statusLabel = resolveNodeStatusLabel(status);
  const connectorColor =
    status === "completed" ? schemeTokens.ramps[tone].step9 : schemeTokens.borderSubtle;

  return (
    <Box
      ariaCurrent={status === "active" ? "step" : undefined}
      as="li"
      style={{
        display: "flex",
        flexDirection: isHorizontal ? "column" : "row",
        alignItems: isHorizontal ? "flex-start" : "stretch",
        gap: tokens.spacing["3"] ?? 12,
        flex: isHorizontal ? 1 : undefined,
        position: "relative",
        paddingInlineEnd: isHorizontal && !isLast ? (tokens.spacing["4"] ?? 16) : 0,
      }}
      testId={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
    >
      <Box
        style={{
          display: "flex",
          flexDirection: isHorizontal ? "row" : "column",
          alignItems: "center",
          alignSelf: isHorizontal ? undefined : "stretch",
          width: isHorizontal ? "100%" : NODE_SIZE,
          flexShrink: 0,
        }}
      >
        <Box style={{ position: "relative", display: "inline-flex", flexShrink: 0 }}>
          <SurfaceFrame
            ariaLabel={statusLabel}
            as="span"
            emphasis={emphasis}
            radius={tokens.radii.full}
            role={statusLabel !== undefined ? "img" : undefined}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: NODE_SIZE,
              height: NODE_SIZE,
              flexShrink: 0,
              boxSizing: "border-box",
              boxShadow:
                status === "active" ? `0 0 0 3px ${schemeTokens.ramps[tone].step4}` : undefined,
            }}
            tier="base"
            tone={tone}
          >
            {renderNodeIcon(status, schemeTokens.ramps[tone].step9, tokens.radii.full)}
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
                : { width: 2, minHeight: 20, flex: 1, backgroundColor: connectorColor }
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
          paddingBottom: !isHorizontal && !isLast ? (tokens.spacing["4"] ?? 16) : 0,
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
                fontVariantNumeric: config.typography.tabularNumerals ? "tabular-nums" : undefined,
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
          <Box
            style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["1.5"] ?? 6 }}
          >
            <PressablePrimitive
              ariaControls={detailsId}
              ariaExpanded={isExpanded}
              onPress={() => {
                onToggle(item.id);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: tokens.spacing["1"] ?? 4,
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
                as="span"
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
                <Icon name="chevron-down" size={12} />
              </Box>
            </PressablePrimitive>

            {detailsCollapsible.isMounted ? (
              <Box
                style={{
                  display: "grid",
                  gridTemplateRows: detailsCollapsible.isExpanded ? "1fr" : "0fr",
                  opacity: detailsCollapsible.isExpanded ? 1 : 0,
                  pointerEvents: detailsCollapsible.isExpanded ? undefined : "none",
                  transition: !animateLayout
                    ? "none"
                    : "grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
                }}
              >
                <Box style={{ overflow: "hidden", minHeight: 0 }}>
                  <SurfaceFrame
                    emphasis="soft"
                    id={detailsId}
                    padding={tokens.spacing["2.5"] ?? 10}
                    radius={tokens.radii.md}
                    testID={testId !== undefined ? `${testId}-details-${item.id}` : undefined}
                    tier="recessed"
                    tone="neutral"
                  >
                    {item.details}
                  </SurfaceFrame>
                </Box>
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
  const haptics = useTactileFeedback();
  // Two timelines without an `id` must not share details ids (aria-controls would cross over).
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(() =>
    buildInitialExpandedSet(items),
  );

  const isHorizontal = orientation === "horizontal";
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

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
          detailsId={`${id ?? generatedId}-details-${item.id}`}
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
