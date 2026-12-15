import { useCallback, useMemo, useRef, useState } from "react";

import { createDisclosureMachine } from "@voloux/core";
import { useCollapsible, useHaptics, useReducedMotion, useSlidingIndicator } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { SidebarItem } from "../types/sidebar-item.js";
import type { SidebarProps } from "../types/sidebar-props.js";
import type { SidebarSection } from "../types/sidebar-section.js";

const DEFAULT_SIDEBAR_WIDTH = 260;
const DEFAULT_COLLAPSED_WIDTH = 64;

function collectInitialOpenIds(sections: readonly SidebarSection[]): string[] {
  const openIds: string[] = [];

  const visitItems = (items: readonly SidebarItem[]): void => {
    for (const item of items) {
      if (item.children !== undefined && item.children.length > 0) {
        if (item.defaultOpen === true) {
          openIds.push(`item:${item.id}`);
        }
        visitItems(item.children);
      }
    }
  };

  for (const section of sections) {
    if (section.collapsible === true && section.defaultOpen !== false) {
      openIds.push(`section:${section.id}`);
    }
    visitItems(section.items);
  }

  return openIds;
}

function formatBadge(badge: number | string | undefined): string | null {
  if (badge === undefined) {
    return null;
  }
  if (typeof badge === "number") {
    if (badge <= 0) {
      return null;
    }
    return String(badge);
  }
  return badge.length > 0 ? badge : null;
}

interface SidebarCollapsibleProps {
  readonly open: boolean;
  readonly children: ReactElement;
}

function SidebarCollapsible(collapsibleProps: SidebarCollapsibleProps): ReactElement | null {
  const collapsible = useCollapsible({ open: collapsibleProps.open });
  if (!collapsible.isMounted) {
    return null;
  }
  return (
    <Box
      style={{
        display: "grid",
        gridTemplateRows: collapsible.isExpanded ? "1fr" : "0fr",
        opacity: collapsible.isExpanded ? 1 : 0,
        transition: collapsible.containerStyle.transition,
      }}
    >
      <Box style={{ overflow: "hidden", minHeight: 0 }}>{collapsibleProps.children}</Box>
    </Box>
  );
}

export function Sidebar(props: SidebarProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const navRef = useRef<unknown>(null);
  const [activeItemEl, setActiveItemEl] = useState<unknown>(null);

  const indicator = useSlidingIndicator({
    containerRef: navRef,
    activeElement: props.activeId !== undefined ? activeItemEl : null,
    orientation: "vertical",
    reducedMotion: isMotionReduced,
  });

  const [uncontrolledCollapsed, setUncontrolledCollapsed] = useState<boolean>(
    props.defaultCollapsed === true,
  );
  const isControlledCollapsed = props.collapsed !== undefined;
  const isCollapsed = props.collapsed ?? uncontrolledCollapsed;

  const [openIds, setOpenIds] = useState<readonly string[]>(() =>
    collectInitialOpenIds(props.sections),
  );

  const openIdSet = useMemo(() => new Set(openIds), [openIds]);

  const { onCollapsedChange, onSelect } = props;

  const toggleGroup = useCallback(
    (groupKey: string): void => {
      haptics.trigger("selection");
      setOpenIds((prev) => {
        const machine = createDisclosureMachine({
          mode: "multiple",
          collapsible: true,
          initialOpenIds: prev,
        });
        return machine.toggle(groupKey);
      });
    },
    [haptics],
  );

  const handleToggleCollapsed = useCallback((): void => {
    const nextCollapsed = !isCollapsed;
    haptics.trigger("selection");
    if (!isControlledCollapsed) {
      setUncontrolledCollapsed(nextCollapsed);
    }
    if (onCollapsedChange !== undefined) {
      onCollapsedChange(nextCollapsed);
    }
  }, [isCollapsed, isControlledCollapsed, haptics, onCollapsedChange]);

  const handleSelectItem = useCallback(
    (itemId: string, disabled: boolean | undefined): void => {
      if (disabled === true) {
        return;
      }
      haptics.trigger("selection");
      if (onSelect !== undefined) {
        onSelect(itemId);
      }
    },
    [haptics, onSelect],
  );

  const tone = props.tone ?? "brand";
  const expandedWidth = props.width ?? DEFAULT_SIDEBAR_WIDTH;
  const collapsedWidth = props.collapsedWidth ?? DEFAULT_COLLAPSED_WIDTH;
  const showCollapseButton = props.showCollapseToggle ?? onCollapsedChange !== undefined;

  const asideStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      width: isCollapsed ? collapsedWidth : expandedWidth,
      height: "100%",
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box",
      transition:
        config.motion.layoutTransitions && !reducedMotion
          ? "width var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
          : undefined,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    isCollapsed,
    collapsedWidth,
    expandedWidth,
    config.motion.layoutTransitions,
    reducedMotion,
    props.style,
  ]);

  const renderSidebarItems = (items: readonly SidebarItem[], depth: number): ReactElement => (
    <Box
      as="ul"
      style={{
        margin: 0,
        padding: 0,
        listStyle: "none",
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["1"] ?? 4,
      }}
    >
      {items.map((item) => {
        const hasChildren = item.children !== undefined && item.children.length > 0;
        const groupKey = `item:${item.id}`;
        const isGroupOpen = openIdSet.has(groupKey);
        const isActive = props.activeId === item.id;
        const isDisabled = item.disabled === true;
        const badgeText = formatBadge(item.badge);
        const indent = isCollapsed ? 0 : depth * (tokens.spacing["3"] ?? 12);
        const foreground = isActive ? schemeTokens.ramps[tone].step11 : schemeTokens.foreground;

        return (
          <Box as="li" key={item.id} style={{ display: "flex", flexDirection: "column" }}>
            <PressablePrimitive
              ariaCurrent={isActive ? "page" : undefined}
              ariaExpanded={hasChildren ? isGroupOpen : undefined}
              ariaLabel={isCollapsed ? item.label : undefined}
              disabled={isDisabled}
              href={!hasChildren ? item.href : undefined}
              onPress={() => {
                if (hasChildren) {
                  toggleGroup(groupKey);
                  return;
                }
                handleSelectItem(item.id, item.disabled);
              }}
              ref={(node) => {
                if (isActive && node !== null) {
                  setActiveItemEl(node);
                }
              }}
              style={{
                position: "relative",
                zIndex: 1,
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: isCollapsed ? "center" : "flex-start",
                gap: tokens.spacing["2.5"] ?? 10,
                minHeight: tokens.controlHeights.sm,
                paddingInlineStart: isCollapsed
                  ? (tokens.spacing["2"] ?? 8)
                  : (tokens.spacing["2.5"] ?? 10) + indent,
                paddingInlineEnd: tokens.spacing["2.5"] ?? 10,
                paddingBlock: tokens.spacing["1.5"] ?? 6,
                borderRadius: tokens.radii.md,
                borderWidth: 0,
                backgroundColor:
                  isActive && !indicator.ready ? schemeTokens.ramps[tone].step3 : "transparent",
                color: foreground,
                opacity: isDisabled ? 0.5 : 1,
                width: "100%",
                boxSizing: "border-box",
                transition: !isMotionReduced
                  ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
                  : undefined,
              }}
              testId={props.testId !== undefined ? `${props.testId}-item-${item.id}` : undefined}
              type={hasChildren || item.href === undefined ? "button" : undefined}
            >
              {item.icon !== undefined ? (
                <Box
                  ariaHidden
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  {item.icon}
                </Box>
              ) : null}

              {!isCollapsed ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    lineHeight: `${tokens.typography.sm.lineHeight}px`,
                    fontWeight: resolveFontWeight(
                      isActive
                        ? config.typography.weights.semibold
                        : config.typography.weights.medium,
                    ),
                    color: foreground,
                    flex: 1,
                    textAlign: "start",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.label}
                </TextPrimitive>
              ) : null}

              {!isCollapsed && badgeText !== null ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${tokens.typography.xs.lineHeight}px`,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    color: schemeTokens.foregroundMuted,
                    paddingInline: tokens.spacing["1.5"] ?? 6,
                    borderRadius: tokens.radii.full,
                    backgroundColor: schemeTokens.ramps.neutral.step3,
                  }}
                >
                  {badgeText}
                </TextPrimitive>
              ) : null}

              {!isCollapsed && hasChildren ? (
                <Box
                  ariaHidden
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: isGroupOpen ? "rotate(90deg)" : "rotate(0deg)",
                    transition: !isMotionReduced
                      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                  }}
                >
                  <StructuralIcon
                    color={schemeTokens.foregroundMuted}
                    name="chevron-right"
                    size={14}
                  />
                </Box>
              ) : null}
            </PressablePrimitive>

            {!isCollapsed && item.children !== undefined && item.children.length > 0 ? (
              <SidebarCollapsible open={isGroupOpen}>
                <Box
                  style={{ marginTop: tokens.spacing["1"] ?? 4 }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-group-${item.id}` : undefined
                  }
                >
                  {renderSidebarItems(item.children, depth + 1)}
                </Box>
              </SidebarCollapsible>
            ) : null}
          </Box>
        );
      })}
    </Box>
  );

  return (
    <Box as="aside" id={props.id} ref={props.ref} style={asideStyle} testId={props.testId}>
      <SurfaceFrame
        emphasis="soft"
        padding={tokens.spacing["3"] ?? 12}
        radius={tokens.radii.none}
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          height: "100%",
          width: "100%",
          gap: tokens.spacing["3"] ?? 12,
          borderInlineEndWidth: 1,
          borderInlineEndStyle: "solid",
          borderInlineEndColor: schemeTokens.borderSubtle,
          boxSizing: "border-box",
        }}
        tier="raised"
        tone="neutral"
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "column",
            gap: tokens.spacing["3"] ?? 12,
            minHeight: 0,
            flex: 1,
          }}
        >
          {props.header !== undefined || showCollapseButton ? (
            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: isCollapsed ? "center" : "space-between",
                gap: tokens.spacing["2"] ?? 8,
              }}
              testId={props.testId !== undefined ? `${props.testId}-header` : undefined}
            >
              {!isCollapsed && props.header !== undefined ? (
                <Box style={{ minWidth: 0, flex: 1 }}>{props.header}</Box>
              ) : null}

              {showCollapseButton ? (
                <PressablePrimitive
                  ariaExpanded={!isCollapsed}
                  ariaLabel={
                    isCollapsed
                      ? (props.expandLabel ?? "Expand sidebar")
                      : (props.collapseLabel ?? "Collapse sidebar")
                  }
                  onPress={handleToggleCollapsed}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: tokens.controlHeights.sm,
                    height: tokens.controlHeights.sm,
                    borderRadius: tokens.radii.md,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    color: schemeTokens.foregroundMuted,
                    flexShrink: 0,
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-collapse-toggle` : undefined
                  }
                  type="button"
                >
                  <StructuralIcon
                    color={schemeTokens.foregroundMuted}
                    name={isCollapsed ? "chevron-right" : "chevron-left"}
                    size={16}
                  />
                </PressablePrimitive>
              ) : null}
            </Box>
          ) : null}

          <Box
            ariaLabel={props.ariaLabel ?? "Workspace navigation"}
            as="nav"
            ref={navRef}
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              gap: tokens.spacing["4"] ?? 16,
              overflowY: "auto",
              flex: 1,
            }}
            testId={props.testId !== undefined ? `${props.testId}-nav` : undefined}
          >
            {indicator.ready && indicator.rect !== null && props.activeId !== undefined ? (
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  borderRadius: tokens.radii.md,
                  backgroundColor: schemeTokens.ramps[tone].step3,
                  pointerEvents: "none",
                  zIndex: 0,
                  transform: indicator.indicatorStyle.transform,
                  width: indicator.rect.width,
                  height: indicator.rect.height,
                  transition: indicator.indicatorStyle.transition,
                }}
                testId={props.testId !== undefined ? `${props.testId}-indicator` : undefined}
              />
            ) : null}
            {props.sections.map((section) => {
              const sectionKey = `section:${section.id}`;
              const isSectionCollapsible = section.collapsible === true;
              const isSectionOpen = !isSectionCollapsible || openIdSet.has(sectionKey);

              let sectionHeader: ReactElement | null = null;
              if (!isCollapsed && section.title !== undefined) {
                if (isSectionCollapsible) {
                  sectionHeader = (
                    <PressablePrimitive
                      ariaExpanded={isSectionOpen}
                      onPress={() => {
                        toggleGroup(sectionKey);
                      }}
                      style={{
                        display: "flex",
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingInline: tokens.spacing["2.5"] ?? 10,
                        paddingBlock: tokens.spacing["1"] ?? 4,
                        borderWidth: 0,
                        backgroundColor: "transparent",
                        color: schemeTokens.foregroundMuted,
                      }}
                      testId={
                        props.testId !== undefined
                          ? `${props.testId}-section-toggle-${section.id}`
                          : undefined
                      }
                      type="button"
                    >
                      <TextPrimitive
                        as="span"
                        style={{
                          fontFamily: config.typography.fontFamily.sans.join(", "),
                          fontSize: tokens.typography.xs.fontSize,
                          lineHeight: `${tokens.typography.xs.lineHeight}px`,
                          fontWeight: resolveFontWeight(config.typography.weights.semibold),
                          color: schemeTokens.foregroundMuted,
                          letterSpacing: 0.4,
                        }}
                      >
                        {section.title}
                      </TextPrimitive>
                      <Box
                        ariaHidden
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          transform: isSectionOpen ? "rotate(90deg)" : "rotate(0deg)",
                          transition: !isMotionReduced
                            ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                            : undefined,
                        }}
                      >
                        <StructuralIcon
                          color={schemeTokens.foregroundMuted}
                          name="chevron-right"
                          size={12}
                        />
                      </Box>
                    </PressablePrimitive>
                  );
                } else {
                  sectionHeader = (
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily: config.typography.fontFamily.sans.join(", "),
                        fontSize: tokens.typography.xs.fontSize,
                        lineHeight: `${tokens.typography.xs.lineHeight}px`,
                        fontWeight: resolveFontWeight(config.typography.weights.semibold),
                        color: schemeTokens.foregroundMuted,
                        paddingInline: tokens.spacing["2.5"] ?? 10,
                        paddingBlock: tokens.spacing["1"] ?? 4,
                        letterSpacing: 0.4,
                      }}
                    >
                      {section.title}
                    </TextPrimitive>
                  );
                }
              }

              return (
                <Box
                  key={section.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: tokens.spacing["1.5"] ?? 6,
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-section-${section.id}` : undefined
                  }
                >
                  {sectionHeader}

                  {isSectionCollapsible ? (
                    <SidebarCollapsible open={isSectionOpen}>
                      {renderSidebarItems(section.items, 0)}
                    </SidebarCollapsible>
                  ) : (
                    renderSidebarItems(section.items, 0)
                  )}
                </Box>
              );
            })}
          </Box>
        </Box>

        {props.footer !== undefined ? (
          <Box
            style={{
              paddingTop: tokens.spacing["2"] ?? 8,
              borderTopWidth: 1,
              borderStyle: "solid",
              borderTopColor: schemeTokens.borderSubtle,
            }}
            testId={props.testId !== undefined ? `${props.testId}-footer` : undefined}
          >
            {props.footer}
          </Box>
        ) : null}
      </SurfaceFrame>
    </Box>
  );
}
