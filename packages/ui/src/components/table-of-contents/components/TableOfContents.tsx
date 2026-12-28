import { useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import {
  useCollapsible,
  useHaptics,
  useReducedMotion,
  useSlidingIndicator,
} from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { FoldStyleResolver, UiLabelStyleResolver } from "../../../shared/index.js";
import { TableOfContentsController } from "../controllers/table_of_contents_controller.js";
import { TableOfContentsStyleResolver } from "../styles/table_of_contents_style_resolver.js";

import type { ReactElement } from "react";

import type { TableOfContentsProps } from "../types/table_of_contents_props.js";
import type { TableOfContentsState } from "../types/table_of_contents_state.js";

export function TableOfContents(props: TableOfContentsProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const isCompact = props.compact === true;
  const listContainerRef = useRef<unknown>(null);
  const [activeItemEl, setActiveItemEl] = useState<unknown>(null);

  const modelOptions = {
    items: props.items,
    activeId: props.activeId,
    compact: props.compact,
    defaultExpanded: props.defaultExpanded,
  };

  const [state, controller] = useMvcController<TableOfContentsState, TableOfContentsController>(
    () => new TableOfContentsController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );

  const isListVisible = !isCompact || state.expanded;
  const collapsible = useCollapsible({ open: isListVisible });

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const titleText = props.title ?? "On this page";
  const weights = TableOfContentsStyleResolver.resolveFontWeights(config);

  const indicator = useSlidingIndicator({
    containerRef: listContainerRef,
    activeElement: state.activeIndex >= 0 ? activeItemEl : null,
    orientation: "vertical",
    reducedMotion: isMotionReduced,
  });

  const rootStyle = useMemo(
    () => TableOfContentsStyleResolver.resolveRootStyle({ tokens, fontFamily, style: props.style }),
    [tokens, fontFamily, props.style],
  );

  return (
    <Box
      ariaLabel={props.ariaLabel ?? titleText}
      as="nav"
      id={props.id}
      ref={props.ref}
      style={rootStyle}
      testId={props.testId}
    >
      {isCompact ? (
        <PressablePrimitive
          ariaExpanded={state.expanded}
          ariaLabel={titleText}
          onPress={() => {
            controller.toggleExpanded(haptics.trigger);
          }}
          style={{
            display: "flex",
            padding: 0,
            borderRadius: tokens.radii.md,
            borderWidth: 0,
            backgroundColor: "transparent",
            width: "100%",
          }}
          testId={props.testId !== undefined ? `${props.testId}-toggle` : undefined}
          type="button"
        >
          <SurfaceFrame
            as="span"
            emphasis="soft"
            radius={tokens.radii.md}
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: tokens.spacing["2"] ?? 8,
              paddingInline: tokens.spacing["3"] ?? 12,
              paddingBlock: tokens.spacing["2"] ?? 8,
              width: "100%",
              boxSizing: "border-box",
            }}
            tier="base"
            tone="neutral"
          >
            <TextPrimitive
              as="span"
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["1.5"] ?? 6,
              }}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: weights.semibold,
                  color: schemeTokens.foregroundMuted,
                }}
              >
                {titleText}
              </TextPrimitive>
              {!state.expanded && state.activeItem !== undefined ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: weights.medium,
                    color: schemeTokens.foreground,
                  }}
                >
                  {state.activeItem.label}
                </TextPrimitive>
              ) : null}
            </TextPrimitive>
            <TextPrimitive
              as="span"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                transform: state.expanded ? "rotate(180deg)" : "rotate(0deg)",
                transition: !isMotionReduced
                  ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : undefined,
              }}
            >
              <Icon name="chevron-down" size="sm" />
            </TextPrimitive>
          </SurfaceFrame>
        </PressablePrimitive>
      ) : (
        <TextPrimitive
          as="span"
          style={{
            fontFamily,
            fontSize: tokens.typography.xs.fontSize,
            lineHeight: `${tokens.typography.xs.lineHeight}px`,
            fontWeight: weights.semibold,
            color: schemeTokens.foregroundMuted,
            ...UiLabelStyleResolver.resolveOverline(config),
          }}
        >
          {titleText}
        </TextPrimitive>
      )}

      <Box
        style={
          isCompact
            ? {
                display: "grid",
                gridTemplateRows: collapsible.isExpanded ? "1fr" : "0fr",
                opacity: collapsible.isExpanded ? 1 : 0,
                transition: collapsible.containerStyle.transition,
              }
            : undefined
        }
      >
        <Box style={isCompact ? FoldStyleResolver.resolveInner(collapsible.isSettled) : undefined}>
          {!isCompact || collapsible.isMounted ? (
            <Box
              ref={listContainerRef}
              style={{ position: "relative", display: "flex", flexDirection: "row" }}
            >
              <Box
                ariaHidden
                style={{
                  position: "relative",
                  width: 2,
                  backgroundColor: TonalFillResolver.resolve(schemeTokens, "medium"),
                  borderRadius: tokens.radii.full,
                  flexShrink: 0,
                }}
                testId={props.testId !== undefined ? `${props.testId}-rail` : undefined}
              >
                {state.activeIndex >= 0 ? (
                  <Box
                    style={
                      indicator.ready && indicator.rect !== null
                        ? {
                            position: "absolute",
                            top: 0,
                            insetInlineStart: 0,
                            width: 2,
                            height: Math.max(12, indicator.rect.height - 8),
                            borderRadius: tokens.radii.full,
                            backgroundColor: schemeTokens.ramps.brand.step9,
                            transform: `translate3d(0, ${String(indicator.rect.y + 4)}px, 0)`,
                            transition:
                              indicator.indicatorStyle.transition ??
                              (!isMotionReduced
                                ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease), height var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                                : undefined),
                          }
                        : {
                            position: "absolute",
                            top: 0,
                            insetInlineStart: 0,
                            width: 2,
                            height: TableOfContentsStyleResolver.defaultRowHeight - 8,
                            borderRadius: tokens.radii.full,
                            backgroundColor: schemeTokens.ramps.brand.step9,
                            transform: `translate3d(0, ${String(state.activeIndex * TableOfContentsStyleResolver.defaultRowHeight + 4)}px, 0)`,
                            transition: !isMotionReduced
                              ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                              : undefined,
                          }
                    }
                  />
                ) : null}
              </Box>

              <Box
                as="ul"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  margin: 0,
                  padding: 0,
                  listStyle: "none",
                  flex: 1,
                }}
                testId={props.testId !== undefined ? `${props.testId}-list` : undefined}
              >
                {props.items.map((item) => {
                  const isActive = item.id === props.activeId;
                  const isHovered = state.hoveredId === item.id;
                  const indentPx = Math.max(0, item.depth - 1) * 12 + 12;
                  const itemColor = TableOfContentsStyleResolver.resolveItemColor(
                    isActive,
                    isHovered,
                    schemeTokens,
                  );

                  return (
                    <Box as="li" key={item.id} style={{ display: "flex" }}>
                      <PressablePrimitive
                        ariaCurrent={isActive ? "location" : undefined}
                        href={item.href}
                        onHoverIn={() => {
                          controller.setHoveredId(item.id);
                        }}
                        onHoverOut={() => {
                          controller.clearHoveredId(item.id);
                        }}
                        onPress={() => {
                          controller.selectItem(item, {
                            onSelect: props.onSelect,
                            onHaptic: haptics.trigger,
                          });
                        }}
                        ref={(node) => {
                          if (isActive && node !== null) {
                            setActiveItemEl(node);
                          }
                        }}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          minHeight: TableOfContentsStyleResolver.defaultRowHeight,
                          paddingInlineStart: indentPx,
                          paddingInlineEnd: tokens.spacing["2"] ?? 8,
                          borderWidth: 0,
                          backgroundColor: "transparent",
                          textDecoration: "none",
                          textAlign: "start",
                          width: "100%",
                          boxSizing: "border-box",
                        }}
                        testId={
                          props.testId !== undefined ? `${props.testId}-item-${item.id}` : undefined
                        }
                        type={item.href === undefined ? "button" : undefined}
                      >
                        <TextPrimitive
                          as="span"
                          style={{
                            fontFamily,
                            fontSize: tokens.typography.sm.fontSize,
                            lineHeight: `${tokens.typography.sm.lineHeight}px`,
                            fontWeight: isActive ? weights.semibold : weights.regular,
                            color: itemColor,
                            transition: !isMotionReduced
                              ? "color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
                              : undefined,
                          }}
                        >
                          {item.label}
                        </TextPrimitive>
                      </PressablePrimitive>
                    </Box>
                  );
                })}
              </Box>
            </Box>
          ) : null}
        </Box>
      </Box>
    </Box>
  );
}
