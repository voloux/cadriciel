import { useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useResizeHandle } from "../../../hooks/use-resize-handle/index.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { BorderStyleResolver, IconSlot, UiLabelStyleResolver } from "../../../shared/index.js";
import { SidebarController } from "../controllers/sidebar_controller.js";
import { SidebarStyleResolver } from "../styles/sidebar_style_resolver.js";
import { formatSidebarBadge } from "../utils/format_sidebar_badge.js";
import { SidebarCollapsible } from "./SidebarCollapsible.js";

import type { ReactElement } from "react";

import type { SidebarItem } from "../types/sidebar_item.js";
import type { SidebarProps } from "../types/sidebar_props.js";
import type { SidebarState } from "../types/sidebar_state.js";

export function Sidebar(props: SidebarProps): ReactElement {
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const navRef = useRef<unknown>(null);
  const [activeItemNode, setActiveItemNode] = useState<{
    readonly id: string;
    readonly el: unknown;
  } | null>(null);

  const indicator = useSlidingIndicator({
    containerRef: navRef,
    activeElement:
      activeItemNode !== null && activeItemNode.id === props.activeId ? activeItemNode.el : null,
    orientation: "vertical",
    reducedMotion: isMotionReduced,
  });

  const modelOptions = {
    sections: props.sections,
    collapsed: props.collapsed,
    defaultCollapsed: props.defaultCollapsed,
  };

  const [state, controller] = useMvcController<SidebarState, SidebarController>(
    () => new SidebarController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );

  const isCollapsed = state.collapsed;
  const openIdSet = useMemo(() => new Set(state.openIds), [state.openIds]);

  const { onCollapsedChange, onSelect, onWidthChange } = props;

  const tone = props.tone ?? "brand";
  const isRtl = direction === "rtl";
  const collapseIconName = SidebarStyleResolver.resolveCollapseIconName(isCollapsed);
  const expandedWidth = props.width ?? SidebarStyleResolver.defaultSidebarWidth;
  const collapsedWidth = props.collapsedWidth ?? SidebarStyleResolver.defaultCollapsedWidth;
  const minWidth = props.minWidth ?? 180;
  const maxWidth = props.maxWidth ?? 480;
  const collapseThreshold = Math.max(collapsedWidth + 24, Math.round(minWidth * 0.7));
  const resizable = props.resizable === true && config.interaction.resizing.enabled;
  const currentExpandedWidth = state.customWidth ?? expandedWidth;
  const showCollapseButton = props.showCollapseToggle ?? onCollapsedChange !== undefined;

  const resize = useResizeHandle({
    orientation: "horizontal",
    size: isCollapsed ? collapsedWidth : currentExpandedWidth,
    defaultSize: expandedWidth,
    minSize: collapsedWidth,
    maxSize: maxWidth,
    enabled: resizable && !isCollapsed,
    onSizeChange: (nextWidth) => {
      controller.handleResizeChange(nextWidth, { collapseThreshold, onWidthChange });
    },
    onResizeEnd: (finalWidth) => {
      controller.handleResizeEnd(finalWidth, {
        collapseThreshold,
        minWidth,
        onWidthChange,
        onCollapsedChange,
        onHaptic: tactile.trigger,
      });
    },
  });

  const edgeSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: !resize.isResizing,
    allowPositive: isCollapsed,
    allowNegative: !isCollapsed,
    onSwipeCommit: (dir) => {
      controller.handleSwipeCommit(dir, { onCollapsedChange, onHaptic: tactile.trigger });
    },
  });

  const asideStyle = useMemo(
    () =>
      SidebarStyleResolver.resolveAsideStyle({
        isCollapsed,
        collapsedWidth,
        currentExpandedWidth,
        layoutTransitions: config.motion.layoutTransitions,
        reducedMotion,
        isResizing: resize.isResizing,
        style: props.style,
      }),
    [
      isCollapsed,
      collapsedWidth,
      currentExpandedWidth,
      config.motion.layoutTransitions,
      reducedMotion,
      resize.isResizing,
      props.style,
    ],
  );
  const weights = SidebarStyleResolver.resolveFontWeights(config);
  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const renderSidebarItems = (items: readonly SidebarItem[], depth: number): ReactElement => (
    <Box
      as="ul"
      style={{
        margin: 0,
        padding: 0,
        listStyle: "none",
        display: "flex",
        flexDirection: "column",
        gap: 0,
      }}
    >
      {items.map((item) => {
        const hasChildren = item.children !== undefined && item.children.length > 0;
        const groupKey = `item:${item.id}`;
        const isGroupOpen = openIdSet.has(groupKey);
        const isActive = props.activeId === item.id;
        const isDisabled = item.disabled === true;
        const badgeText = formatSidebarBadge(item.badge);
        const indent = isCollapsed ? 0 : depth * (tokens.spacing["3"] ?? 12);
        const foreground = isActive ? schemeTokens.ramps[tone].step11 : schemeTokens.foreground;

        return (
          <Box as="li" key={item.id} style={{ display: "flex", flexDirection: "column" }}>
            <PressablePrimitive
              ariaCurrent={isActive ? "page" : undefined}
              ariaExpanded={hasChildren ? isGroupOpen : undefined}
              ariaLabel={isCollapsed ? item.label : undefined}
              disabled={isDisabled}
              focusRing="inside"
              href={!hasChildren ? item.href : undefined}
              onPress={() => {
                if (hasChildren) {
                  controller.toggleGroup(groupKey, tactile.trigger);
                  return;
                }
                controller.selectItem(item.id, item.disabled, {
                  onSelect,
                  onHaptic: tactile.trigger,
                });
              }}
              ref={(node) => {
                if (isActive && node !== null) {
                  setActiveItemNode((prev) =>
                    prev !== null && prev.id === item.id && prev.el === node
                      ? prev
                      : { id: item.id, el: node },
                  );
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
                  isActive && !indicator.ready
                    ? TonalFillResolver.resolve(schemeTokens, "subtle", tone)
                    : "transparent",
                color: foreground,
                opacity: isDisabled ? config.interaction.disabledOpacity : 1,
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
                <TextPrimitive
                  as="span"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <IconSlot icon={item.icon} size={16} />
                </TextPrimitive>
              ) : null}

              {!isCollapsed ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: uiFontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                    lineHeight: `${tokens.typography.sm.lineHeight}px`,
                    fontWeight: isActive ? weights.semibold : weights.medium,
                    ...UiLabelStyleResolver.resolve(config),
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
                    fontFamily: uiFontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${tokens.typography.xs.lineHeight}px`,
                    fontWeight: weights.medium,
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.foregroundMuted,
                    paddingInline: tokens.spacing["1.5"] ?? 6,
                    borderRadius: tokens.radii.full,
                    backgroundColor: TonalFillResolver.resolve(schemeTokens),
                  }}
                >
                  {badgeText}
                </TextPrimitive>
              ) : null}

              {!isCollapsed && hasChildren ? (
                <TextPrimitive
                  as="span"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: isGroupOpen ? `rotate(${isRtl ? -90 : 90}deg)` : "rotate(0deg)",
                    transition: !isMotionReduced
                      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                  }}
                >
                  <Icon
                    color={schemeTokens.foregroundMuted}
                    mirrorInRtl
                    name="chevron-right"
                    size={14}
                  />
                </TextPrimitive>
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
    <Box
      as="aside"
      desktopDragRegion={props.desktopDragRegion}
      id={props.id}
      onLostPointerCapture={(event) => {
        edgeSwipe.handlers.onLostPointerCapture({
          pointerId: event.pointerId ?? 0,
          clientX: event.clientX,
          clientY: event.clientY,
          currentTarget: event.currentTarget,
        });
      }}
      onPointerCancel={(event) => {
        edgeSwipe.handlers.onPointerCancel({
          pointerId: event.pointerId ?? 0,
          clientX: event.clientX,
          clientY: event.clientY,
          currentTarget: event.currentTarget,
        });
      }}
      onPointerDown={(event) => {
        edgeSwipe.handlers.onPointerDown({
          pointerId: event.pointerId ?? 0,
          clientX: event.clientX,
          clientY: event.clientY,
          currentTarget: event.currentTarget,
        });
      }}
      onPointerMove={(event) => {
        edgeSwipe.handlers.onPointerMove({
          pointerId: event.pointerId ?? 0,
          clientX: event.clientX,
          clientY: event.clientY,
          currentTarget: event.currentTarget,
        });
      }}
      onPointerUp={(event) => {
        edgeSwipe.handlers.onPointerUp({
          pointerId: event.pointerId ?? 0,
          clientX: event.clientX,
          clientY: event.clientY,
          currentTarget: event.currentTarget,
        });
      }}
      ref={props.ref}
      style={asideStyle}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis="soft"
        padding={tokens.spacing["3"] ?? 12}
        radius={tokens.radii.none}
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          flex: 1,
          minHeight: 0,
          width: "100%",
          gap: tokens.spacing["3"] ?? 12,
          borderWidth: 0,
          borderInlineEndWidth: BorderStyleResolver.resolveWidth(tokens),
          borderInlineEndStyle: "solid",
          borderInlineEndColor: BorderStyleResolver.resolveColor(
            tokens,
            schemeTokens,
            schemeTokens.borderSubtle,
          ),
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
                  onPress={() => {
                    controller.toggleCollapsed({ onCollapsedChange, onHaptic: tactile.trigger });
                  }}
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
                  <Icon color={schemeTokens.foregroundMuted} name={collapseIconName} size={16} />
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
              <SurfaceFrame
                distinct
                emphasis="soft"
                radius={tokens.radii.md}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  boxSizing: "border-box",
                  pointerEvents: "none",
                  zIndex: 0,
                  transform: indicator.indicatorStyle.transform,
                  width: indicator.rect.width,
                  height: indicator.rect.height,
                  transition: indicator.indicatorStyle.transition,
                }}
                suppressTransform
                testID={props.testId !== undefined ? `${props.testId}-indicator` : undefined}
                tier="raised"
                tone={tone}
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
                      focusRing="inside"
                      onPress={() => {
                        controller.toggleGroup(sectionKey, tactile.trigger);
                      }}
                      style={{
                        display: "flex",
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingInline: tokens.spacing["2.5"] ?? 10,
                        paddingBlock: tokens.spacing["1"] ?? 4,
                        borderRadius: tokens.radii.sm,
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
                          fontFamily: uiFontFamily,
                          fontSize: tokens.typography.xs.fontSize,
                          lineHeight: `${tokens.typography.xs.lineHeight}px`,
                          fontWeight: weights.semibold,
                          color: schemeTokens.foregroundMuted,
                          letterSpacing: 0.4,
                        }}
                      >
                        {section.title}
                      </TextPrimitive>
                      <TextPrimitive
                        as="span"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          transform: isSectionOpen
                            ? `rotate(${isRtl ? -90 : 90}deg)`
                            : "rotate(0deg)",
                          transition: !isMotionReduced
                            ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                            : undefined,
                        }}
                      >
                        <Icon
                          color={schemeTokens.foregroundMuted}
                          mirrorInRtl
                          name="chevron-right"
                          size={12}
                        />
                      </TextPrimitive>
                    </PressablePrimitive>
                  );
                } else {
                  sectionHeader = (
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily: uiFontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        lineHeight: `${tokens.typography.xs.lineHeight}px`,
                        fontWeight: weights.semibold,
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
              borderWidth: 0,
              borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
              borderStyle: "solid",
              borderTopColor: schemeTokens.borderSubtle,
            }}
            testId={props.testId !== undefined ? `${props.testId}-footer` : undefined}
          >
            {props.footer}
          </Box>
        ) : null}
      </SurfaceFrame>
      {resizable && !isCollapsed ? (
        <Box
          ariaLabel={messages.resizeSidebar}
          ariaOrientation="vertical"
          ariaValueMax={maxWidth}
          ariaValueMin={minWidth}
          ariaValueNow={Math.round(currentExpandedWidth)}
          onClick={() => {
            controller.handleResizeClick(
              config.interaction.gestures.doubleTapWindowMs,
              resize.handlers.onDoubleClick,
            );
          }}
          onKeyDown={resize.handlers.onKeyDown}
          onLostPointerCapture={(event) => {
            event.stopPropagation();
            resize.handlers.onLostPointerCapture({
              pointerId: event.pointerId ?? 0,
              clientX: event.clientX,
              clientY: event.clientY,
              currentTarget: event.currentTarget,
            });
          }}
          onPointerCancel={(event) => {
            event.stopPropagation();
            resize.handlers.onPointerCancel({
              pointerId: event.pointerId ?? 0,
              clientX: event.clientX,
              clientY: event.clientY,
              currentTarget: event.currentTarget,
            });
          }}
          onPointerDown={(event) => {
            event.stopPropagation();
            resize.handlers.onPointerDown({
              pointerId: event.pointerId ?? 0,
              clientX: event.clientX,
              clientY: event.clientY,
              currentTarget: event.currentTarget,
            });
          }}
          onPointerMove={(event) => {
            event.stopPropagation();
            resize.handlers.onPointerMove({
              pointerId: event.pointerId ?? 0,
              clientX: event.clientX,
              clientY: event.clientY,
              currentTarget: event.currentTarget,
            });
          }}
          onPointerUp={(event) => {
            event.stopPropagation();
            resize.handlers.onPointerUp({
              pointerId: event.pointerId ?? 0,
              clientX: event.clientX,
              clientY: event.clientY,
              currentTarget: event.currentTarget,
            });
          }}
          focusRing="inside"
          role="separator"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            insetInlineEnd: -Math.floor(resize.hitWidthPx / 2),
            width: resize.hitWidthPx,
            zIndex: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "col-resize",
            touchAction: "none",
          }}
          tabIndex={0}
          testId={props.testId !== undefined ? `${props.testId}-resize-handle` : undefined}
        >
          <Box
            style={{
              width: 2,
              height: 32,
              borderRadius: tokens.radii.full,
              backgroundColor: resize.isResizing
                ? schemeTokens.ramps[tone].step9
                : schemeTokens.borderStrong,
            }}
          />
          {resize.showHud ? (
            <Box
              style={{
                position: "absolute",
                top: "50%",
                insetInlineStart: resize.hitWidthPx + 8,
                transform: "translateY(-50%)",
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderRadius: tokens.radii.sm,
                backgroundColor: schemeTokens.foreground,
                pointerEvents: "none",
                whiteSpace: "nowrap",
              }}
              testId={props.testId !== undefined ? `${props.testId}-resize-hud` : undefined}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: uiFontFamily,
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${tokens.typography.xs.lineHeight}px`,
                  fontVariantNumeric: "tabular-nums",
                  color: schemeTokens.ramps.neutral.step1,
                }}
              >
                {resize.hudLabel}
              </TextPrimitive>
            </Box>
          ) : null}
        </Box>
      ) : null}
    </Box>
  );
}
