import { useCollapsible } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  estimateWordWidth,
  FirstLineStyleResolver,
  FoldStyleResolver,
  FontWeightStyleResolver,
  TextSlot,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { TIMELINE_NODE_SIZE } from "../constants/timeline_node_size.js";
import { TimelineStyleResolver } from "../styles/timeline_style_resolver.js";
import { resolveTimelineNodeStatusLabel } from "../utils/resolve_timeline_node_status_label.js";
import { resolveTimelineTone } from "../utils/resolve_timeline_tone.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TimelineItemRowProps } from "../types/timeline_item_row_props.js";
import type { TimelineStatus } from "../types/timeline_status.js";

export function TimelineItemRow(props: TimelineItemRowProps): ReactElement {
  const { item, isLast, isHorizontal, isExpanded, detailsId, reducedMotion, testId, onToggle } =
    props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const bodyTextStyle = {
    fontFamily,
    fontSize: tokens.typography.sm.fontSize,
    lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
  };
  const animateLayout = config.motion.layoutTransitions && !reducedMotion;
  const detailsCollapsible = useCollapsible({
    open: isExpanded,
    durationMs: animateLayout ? undefined : 0,
  });

  const status: TimelineStatus = item.status ?? "upcoming";
  const tone = resolveTimelineTone(status, item.tone);
  const emphasis = TimelineStyleResolver.resolveNodeEmphasis(status);
  const statusLabel = resolveTimelineNodeStatusLabel(status);
  const connectorColor =
    status === "completed" ? schemeTokens.ramps[tone].step9 : schemeTokens.borderSubtle;

  const nodeSize = TextScaleResolver.resolve(tokens, TIMELINE_NODE_SIZE);
  const dotSize = TextScaleResolver.resolve(tokens, 8);
  const connectorGap = tokens.spacing["2"] ?? 8;
  const connectorMinWidth = 20;
  const { sm, xs } = tokens.typography;
  const horizontalStyle: PrimitiveStyle = {
    flex: 1,
    minContentWidth: Math.max(
      nodeSize + connectorGap + connectorMinWidth,
      estimateWordWidth(item.title, sm.fontSize),
      estimateWordWidth(item.timestamp, xs.fontSize),
      estimateWordWidth(item.description, sm.fontSize),
    ),
    paddingInlineEnd: isLast ? 0 : (tokens.spacing["4"] ?? 16),
  };

  let nodeIcon: ReactElement | null = null;
  if (status === "completed") {
    nodeIcon = <Icon name="check-lg" size="xs" />;
  } else if (status === "error") {
    nodeIcon = <Icon name="exclamation-circle" size="xs" />;
  } else if (status === "active") {
    nodeIcon = (
      <Box
        as="span"
        style={{
          width: dotSize,
          height: dotSize,
          borderRadius: tokens.radii.full,
          backgroundColor: schemeTokens.ramps[tone].step9,
        }}
      />
    );
  }

  return (
    <Box
      ariaCurrent={status === "active" ? "step" : undefined}
      as="li"
      style={{
        display: "flex",
        flexDirection: isHorizontal ? "column" : "row",
        alignItems: isHorizontal ? "flex-start" : "stretch",
        gap: tokens.spacing["3"] ?? 12,
        position: "relative",
        ...(isHorizontal ? horizontalStyle : { paddingInlineEnd: 0 }),
      }}
      testId={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
    >
      <Box
        style={{
          display: "flex",
          flexDirection: isHorizontal ? "row" : "column",
          alignItems: "center",
          alignSelf: isHorizontal ? undefined : "stretch",
          width: isHorizontal ? "100%" : nodeSize,
          flexShrink: 0,
        }}
      >
        <Box style={{ position: "relative", display: "inline-flex", flexShrink: 0 }}>
          <SurfaceFrame
            ariaLabel={statusLabel}
            as="span"
            distinct
            emphasis={emphasis}
            radius={tokens.radii.full}
            role={statusLabel !== undefined ? "img" : undefined}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: nodeSize,
              height: nodeSize,
              flexShrink: 0,
              boxSizing: "border-box",
              boxShadow:
                status === "active"
                  ? `0 0 0 3px ${TonalFillResolver.resolve(schemeTokens, "medium", tone)}`
                  : undefined,
            }}
            tier="base"
            tone={tone}
          >
            {nodeIcon}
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
                    minWidth: connectorMinWidth,
                    marginInlineStart: connectorGap,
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
          ...(isHorizontal
            ? undefined
            : FirstLineStyleResolver.resolveText(tokens.typography.sm.lineHeight, nodeSize)),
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
              lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
              fontWeight: FontWeightStyleResolver.resolve(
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
                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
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
            style={{ ...bodyTextStyle, margin: 0, color: schemeTokens.foregroundMuted }}
          >
            {item.description}
          </TextPrimitive>
        ) : null}

        {item.details !== undefined ? (
          <Box
            style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["1.5"] ?? 6 }}
          >
            <PressablePrimitive
              ariaControls={detailsCollapsible.isMounted ? detailsId : undefined}
              ariaExpanded={isExpanded}
              expandHitTarget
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
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                alignSelf: "flex-start",
              }}
              testId={testId !== undefined ? `${testId}-toggle-${item.id}` : undefined}
              type="button"
            >
              <TextPrimitive as="span" style={UiLabelStyleResolver.resolveButton(config)}>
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
                <Icon name="chevron-down" size="xs" />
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
                <Box style={FoldStyleResolver.resolveInner(detailsCollapsible.isSettled)}>
                  <SurfaceFrame
                    emphasis="soft"
                    id={detailsId}
                    padding={tokens.spacing["2.5"] ?? 10}
                    radius={tokens.radii.md}
                    testID={testId !== undefined ? `${testId}-details-${item.id}` : undefined}
                    tier="recessed"
                    tone="neutral"
                  >
                    <TextSlot content={item.details} style={bodyTextStyle} />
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
