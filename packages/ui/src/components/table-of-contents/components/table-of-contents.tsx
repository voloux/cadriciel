import { useCallback, useMemo, useRef, useState } from "react";

import {
  useCollapsible,
  useHaptics,
  useReducedMotion,
  useSlidingIndicator,
} from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TableOfContentsItem } from "../types/table-of-contents-item.js";
import type { TableOfContentsProps } from "../types/table-of-contents-props.js";

const DEFAULT_ROW_HEIGHT = 32;

export function TableOfContents(props: TableOfContentsProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const isCompact = props.compact === true;
  const [expanded, setExpanded] = useState(props.defaultExpanded ?? !isCompact);
  const isListVisible = !isCompact || expanded;
  const collapsible = useCollapsible({ open: isListVisible });
  const listContainerRef = useRef<unknown>(null);
  const [activeItemEl, setActiveItemEl] = useState<unknown>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const titleText = props.title ?? "On this page";

  const activeIndex = useMemo(() => {
    if (props.activeId === undefined) {
      return -1;
    }
    for (let index = 0; index < props.items.length; index += 1) {
      const candidate = props.items[index];
      if (candidate !== undefined && candidate.id === props.activeId) {
        return index;
      }
    }
    return -1;
  }, [props.items, props.activeId]);

  const activeItem = activeIndex >= 0 ? props.items[activeIndex] : undefined;

  const indicator = useSlidingIndicator({
    containerRef: listContainerRef,
    activeElement: activeIndex >= 0 ? activeItemEl : null,
    orientation: "vertical",
    reducedMotion: isMotionReduced,
  });

  const { onSelect } = props;

  const handleToggle = useCallback((): void => {
    haptics.trigger("selection");
    setExpanded((prev) => !prev);
  }, [haptics]);

  const handleItemPress = useCallback(
    (item: TableOfContentsItem): void => {
      haptics.trigger("selection");
      if (onSelect !== undefined) {
        onSelect(item.id, item);
      }
    },
    [haptics, onSelect],
  );

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["2"] ?? 8,
      fontFamily,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, fontFamily, props.style]);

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
          ariaExpanded={expanded}
          ariaLabel={titleText}
          onPress={handleToggle}
          style={{
            display: "flex",
            padding: 0,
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
              style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  color: schemeTokens.foregroundMuted,
                }}
              >
                {titleText}
              </TextPrimitive>
              {!expanded && activeItem !== undefined ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    color: schemeTokens.foreground,
                  }}
                >
                  {activeItem.label}
                </TextPrimitive>
              ) : null}
            </TextPrimitive>
            <TextPrimitive
              as="span"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                transition: !isMotionReduced
                  ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : undefined,
              }}
            >
              <Icon name="chevron-down" size={14} />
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
            fontWeight: resolveFontWeight(config.typography.weights.semibold),
            color: schemeTokens.foregroundMuted,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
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
        <Box style={isCompact ? { overflow: "hidden", minHeight: 0 } : undefined}>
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
                  backgroundColor: schemeTokens.borderSubtle,
                  borderRadius: tokens.radii.full,
                  flexShrink: 0,
                }}
                testId={props.testId !== undefined ? `${props.testId}-rail` : undefined}
              >
                {activeIndex >= 0 ? (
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
                            height: DEFAULT_ROW_HEIGHT - 8,
                            borderRadius: tokens.radii.full,
                            backgroundColor: schemeTokens.ramps.brand.step9,
                            transform: `translate3d(0, ${String(activeIndex * DEFAULT_ROW_HEIGHT + 4)}px, 0)`,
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
                  const isHovered = hoveredId === item.id;
                  const indentPx = Math.max(0, item.depth - 1) * 12 + 12;

                  let itemColor = schemeTokens.foregroundMuted;
                  if (isActive) {
                    itemColor = schemeTokens.ramps.brand.step11;
                  } else if (isHovered) {
                    itemColor = schemeTokens.foreground;
                  }

                  return (
                    <Box as="li" key={item.id} style={{ display: "flex" }}>
                      <PressablePrimitive
                        ariaCurrent={isActive ? "location" : undefined}
                        href={item.href}
                        onHoverIn={() => {
                          setHoveredId(item.id);
                        }}
                        onHoverOut={() => {
                          setHoveredId((prev) => (prev === item.id ? null : prev));
                        }}
                        onPress={() => {
                          handleItemPress(item);
                        }}
                        ref={(node) => {
                          if (isActive && node !== null) {
                            setActiveItemEl(node);
                          }
                        }}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          minHeight: DEFAULT_ROW_HEIGHT,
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
                            fontWeight: resolveFontWeight(
                              isActive
                                ? config.typography.weights.semibold
                                : config.typography.weights.regular,
                            ),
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
