import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { resolveLogicalDirection } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  Icon,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { computeConcentricRadius } from "@voloux/ui/tokens";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { BreadcrumbItem } from "../types/breadcrumb-item.js";
import type { BreadcrumbsProps } from "../types/breadcrumbs-props.js";

interface BreadcrumbKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

const EMPTY_ITEMS: readonly BreadcrumbItem[] = [];
const DEFAULT_ELLIPSIS_RECT: BoundingRect = { x: 0, y: 0, width: 28, height: 24 };
const DEFAULT_MENU_RECT: BoundingRect = { x: 0, y: 0, width: 160, height: 96 };

function getItemKey(item: BreadcrumbItem): string {
  if (item.id !== undefined) {
    return item.id;
  }
  if (item.href !== undefined) {
    return `${item.label}:${item.href}`;
  }
  return item.label;
}

export function Breadcrumbs(props: BreadcrumbsProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [ellipsisHovered, setEllipsisHovered] = useState(false);
  const [hoveredHiddenKey, setHoveredHiddenKey] = useState<string | null>(null);
  const [focusedHiddenIndex, setFocusedHiddenIndex] = useState<number>(0);
  const [anchorRect, setAnchorRect] = useState<BoundingRect>(DEFAULT_ELLIPSIS_RECT);
  const [floatingRect, setFloatingRect] = useState<BoundingRect>(DEFAULT_MENU_RECT);
  const ellipsisRef = useRef<unknown>(null);
  const ellipsisButtonRef = useRef<unknown>(null);
  const menuRef = useRef<unknown>(null);
  const hiddenItemRefs = useRef<unknown[]>([]);
  const outsidePressRefs = useMemo(() => [ellipsisRef, menuRef], []);

  const writingDirection = props.dir ?? (config.layout.direction === "rtl" ? "rtl" : "ltr");
  const chevronName =
    resolveLogicalDirection("end", writingDirection) === "right" ? "chevron-right" : "chevron-left";

  const { leadingItems, hiddenItems, trailingItems } = useMemo(() => {
    if (
      props.maxItems === undefined ||
      props.maxItems < 2 ||
      props.items.length <= props.maxItems
    ) {
      return { leadingItems: props.items, hiddenItems: EMPTY_ITEMS, trailingItems: EMPTY_ITEMS };
    }
    const beforeCount = Math.max(1, props.itemsBeforeCollapse ?? 1);
    const defaultAfter = Math.max(1, props.maxItems - beforeCount - 1);
    const afterCount = Math.max(1, props.itemsAfterCollapse ?? defaultAfter);
    const totalVisible = beforeCount + afterCount;

    if (totalVisible >= props.items.length) {
      return { leadingItems: props.items, hiddenItems: EMPTY_ITEMS, trailingItems: EMPTY_ITEMS };
    }

    const startSplit = beforeCount;
    const endSplit = props.items.length - afterCount;

    return {
      leadingItems: props.items.slice(0, startSplit),
      hiddenItems: props.items.slice(startSplit, endSplit),
      trailingItems: props.items.slice(endSplit),
    };
  }, [props.items, props.maxItems, props.itemsBeforeCollapse, props.itemsAfterCollapse]);

  const handleCloseMenu = useCallback((): void => {
    setMenuOpen(false);
  }, []);

  useOutsidePress(outsidePressRefs, handleCloseMenu, menuOpen);

  // Menu items own DOM focus while the menu is open (APG menu button pattern); without this the
  // first ArrowDown from the trigger skipped the first item.
  useEffect(() => {
    if (menuOpen) {
      focusDomElement(hiddenItemRefs.current[0]);
    }
  }, [menuOpen]);

  // Closing from inside the menu unmounts the focused item; hand focus back to the trigger.
  const closeMenuAndRestoreFocus = useCallback((): void => {
    setMenuOpen(false);
    focusDomElement(ellipsisButtonRef.current);
  }, []);

  const floatingPosition = useFloatingPosition({
    open: menuOpen,
    anchorRect,
    floatingRect,
    placement: writingDirection === "rtl" ? "bottom-end" : "bottom-start",
    offset: tokens.spacing["1"] ?? 4,
    padding: 8,
  });

  const handleToggleMenu = useCallback((): void => {
    tactile.trigger("selection");
    setFocusedHiddenIndex(0);
    setMenuOpen((prev) => !prev);
  }, [tactile]);

  const handleMenuKeyDown = useCallback(
    (event: BreadcrumbKeyEvent): void => {
      if (!menuOpen) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        // Items and the menu container share this handler; stop here so it runs once.
        event.stopPropagation();
        closeMenuAndRestoreFocus();
        tactile.trigger("impactLight");
        return;
      }
      if (event.key === "Tab") {
        // Close without preventing default: focus returns to the trigger and Tab continues.
        event.stopPropagation();
        closeMenuAndRestoreFocus();
        return;
      }
      if (hiddenItems.length === 0) {
        return;
      }
      let nextIndex: number | null = null;
      if (event.key === "ArrowDown") {
        nextIndex = (focusedHiddenIndex + 1) % hiddenItems.length;
      } else if (event.key === "ArrowUp") {
        nextIndex = (focusedHiddenIndex - 1 + hiddenItems.length) % hiddenItems.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = hiddenItems.length - 1;
      }
      if (nextIndex !== null) {
        event.preventDefault();
        event.stopPropagation();
        setFocusedHiddenIndex(nextIndex);
        focusDomElement(hiddenItemRefs.current[nextIndex]);
        tactile.trigger("selection");
      }
    },
    [closeMenuAndRestoreFocus, focusedHiddenIndex, hiddenItems.length, menuOpen, tactile],
  );

  const navStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = { display: "flex", alignItems: "center", boxSizing: "border-box" };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  const renderSeparator = (): ReactElement => (
    <Box
      ariaHidden
      style={{
        display: "inline-flex",
        alignItems: "center",
        color: schemeTokens.foregroundMuted,
        flexShrink: 0,
      }}
    >
      {props.separator ?? (
        <Icon color={schemeTokens.foregroundMuted} name={chevronName} size={14} />
      )}
    </Box>
  );

  const renderBreadcrumbNode = (item: BreadcrumbItem, isTerminal: boolean): ReactElement => {
    const itemTestId =
      props.testId !== undefined ? `${props.testId}-item-${getItemKey(item)}` : undefined;

    if (isTerminal) {
      return (
        <Box
          ariaCurrent="page"
          style={{
            display: "inline-flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["1"] ?? 4,
          }}
          testId={itemTestId}
        >
          {item.icon !== undefined ? (
            <TextPrimitive as="span" style={{ display: "inline-flex", alignItems: "center" }}>
              {item.icon}
            </TextPrimitive>
          ) : null}
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${tokens.typography.sm.lineHeight}px`,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              color: schemeTokens.foreground,
            }}
          >
            {item.label}
          </TextPrimitive>
        </Box>
      );
    }

    if (item.href !== undefined || item.onPress !== undefined) {
      const itemKey = getItemKey(item);
      const isHovered = hoveredKey === itemKey;
      const linkColor = isHovered ? schemeTokens.foreground : schemeTokens.foregroundMuted;
      return (
        <PressablePrimitive
          href={item.href}
          onHoverIn={() => {
            setHoveredKey(itemKey);
          }}
          onHoverOut={() => {
            setHoveredKey((prev) => (prev === itemKey ? null : prev));
          }}
          onPress={() => {
            tactile.trigger("selection");
            if (item.onPress !== undefined) {
              item.onPress();
            }
          }}
          style={{
            display: "inline-flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["1"] ?? 4,
            borderWidth: 0,
            backgroundColor: "transparent",
            padding: 0,
            color: linkColor,
            textDecoration: "none",
            transition: !isMotionReduced
              ? "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
              : undefined,
          }}
          testId={itemTestId}
          type={item.href === undefined ? "button" : undefined}
        >
          {item.icon !== undefined ? (
            <TextPrimitive as="span" style={{ display: "inline-flex", alignItems: "center" }}>
              {item.icon}
            </TextPrimitive>
          ) : null}
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${tokens.typography.sm.lineHeight}px`,
              fontWeight: resolveFontWeight(config.typography.weights.medium),
              color: linkColor,
              transition: !isMotionReduced
                ? "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                : undefined,
            }}
          >
            {item.label}
          </TextPrimitive>
        </PressablePrimitive>
      );
    }

    return (
      <Box
        style={{
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing["1"] ?? 4,
        }}
        testId={itemTestId}
      >
        {item.icon !== undefined ? (
          <Box ariaHidden style={{ display: "inline-flex", alignItems: "center" }}>
            {item.icon}
          </Box>
        ) : null}
        <TextPrimitive
          as="span"
          style={{
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${tokens.typography.sm.lineHeight}px`,
            fontWeight: resolveFontWeight(config.typography.weights.medium),
            color: schemeTokens.foregroundMuted,
          }}
        >
          {item.label}
        </TextPrimitive>
      </Box>
    );
  };

  const hasHidden = hiddenItems.length > 0;
  const lastOverallIndex = props.items.length - 1;

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Breadcrumb"}
      as="nav"
      dir={writingDirection}
      id={props.id}
      ref={props.ref}
      style={navStyle}
      testId={props.testId}
    >
      <Box
        as="ol"
        style={{
          margin: 0,
          padding: 0,
          listStyle: "none",
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: tokens.spacing["1.5"] ?? 6,
        }}
      >
        {leadingItems.map((item, idx) => {
          const isTerminal = !hasHidden && idx === lastOverallIndex;
          return (
            <Box
              as="li"
              key={`lead-${getItemKey(item)}`}
              style={{
                display: "inline-flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["1.5"] ?? 6,
              }}
            >
              {renderBreadcrumbNode(item, isTerminal)}
              {!isTerminal ? renderSeparator() : null}
            </Box>
          );
        })}

        {hasHidden ? (
          <Box
            as="li"
            ref={ellipsisRef}
            style={{
              position: "relative",
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["1.5"] ?? 6,
            }}
          >
            <MeasuredView onMeasure={setAnchorRect} style={{ display: "inline-flex" }}>
              <PressablePrimitive
                ariaExpanded={menuOpen}
                ariaHasPopup="menu"
                ariaLabel={props.collapseLabel ?? "Show hidden breadcrumbs"}
                onHoverIn={() => {
                  setEllipsisHovered(true);
                }}
                onHoverOut={() => {
                  setEllipsisHovered(false);
                }}
                onKeyDown={handleMenuKeyDown}
                onPress={handleToggleMenu}
                ref={ellipsisButtonRef}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minWidth: 28,
                  height: 24,
                  paddingInline: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor:
                    menuOpen || ellipsisHovered ? schemeTokens.ramps.neutral.step3 : "transparent",
                  color:
                    menuOpen || ellipsisHovered
                      ? schemeTokens.foreground
                      : schemeTokens.foregroundMuted,
                  transition: !isMotionReduced
                    ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                    : undefined,
                }}
                testId={props.testId !== undefined ? `${props.testId}-ellipsis` : undefined}
                type="button"
              >
                <Icon
                  color={
                    menuOpen || ellipsisHovered
                      ? schemeTokens.foreground
                      : schemeTokens.foregroundMuted
                  }
                  name="three-dots"
                  size={16}
                />
              </PressablePrimitive>
            </MeasuredView>

            {menuOpen ? (
              <PortalPrimitive
                layer={config.layout.zIndex.popover}
                onRequestClose={handleCloseMenu}
                visible={menuOpen}
              >
                <Box
                  ariaLabel={props.collapseLabel ?? "Hidden breadcrumbs"}
                  onKeyDown={handleMenuKeyDown}
                  ref={menuRef}
                  role="menu"
                  style={{
                    position: "fixed",
                    top: floatingPosition.y,
                    left: floatingPosition.x,
                    zIndex: config.layout.zIndex.popover,
                    minWidth: 160,
                    transformOrigin: writingDirection === "rtl" ? "top right" : "top left",
                    animation: !isMotionReduced
                      ? "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-ellipsis-menu` : undefined}
                >
                  <MeasuredView onMeasure={setFloatingRect}>
                    <SurfaceFrame
                      emphasis="glass"
                      padding={tokens.spacing["1"] ?? 4}
                      radius={tokens.radii.lg}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: tokens.spacing["0.5"] ?? 2,
                      }}
                      tier="floating"
                      tone="neutral"
                    >
                      {hiddenItems.map((hiddenItem, hiddenIdx) => {
                        const hiddenKey = getItemKey(hiddenItem);
                        const isHiddenHovered = hoveredHiddenKey === hiddenKey;
                        const itemRadius = computeConcentricRadius(
                          tokens.radii.lg,
                          tokens.spacing["1"] ?? 4,
                          config.geometry.concentricRadius,
                        );
                        return (
                          <PressablePrimitive
                            href={hiddenItem.href}
                            key={`hidden-${hiddenKey}`}
                            onFocus={() => {
                              setFocusedHiddenIndex(hiddenIdx);
                            }}
                            onHoverIn={() => {
                              setHoveredHiddenKey(hiddenKey);
                              setFocusedHiddenIndex(hiddenIdx);
                            }}
                            onHoverOut={() => {
                              setHoveredHiddenKey((prev) => (prev === hiddenKey ? null : prev));
                            }}
                            onKeyDown={handleMenuKeyDown}
                            onPress={() => {
                              tactile.trigger("selection");
                              closeMenuAndRestoreFocus();
                              if (hiddenItem.onPress !== undefined) {
                                hiddenItem.onPress();
                              }
                            }}
                            ref={(node) => {
                              hiddenItemRefs.current[hiddenIdx] = node;
                            }}
                            role="menuitem"
                            style={{
                              display: "flex",
                              flexDirection: "row",
                              alignItems: "center",
                              gap: tokens.spacing["2"] ?? 8,
                              paddingInline: tokens.spacing["2.5"] ?? 10,
                              paddingBlock: tokens.spacing["1.5"] ?? 6,
                              borderRadius: itemRadius,
                              borderWidth: 0,
                              backgroundColor: isHiddenHovered
                                ? schemeTokens.ramps.neutral.step3
                                : "transparent",
                              color: schemeTokens.foreground,
                              textDecoration: "none",
                              textAlign: "start",
                              transition: !isMotionReduced
                                ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                                : undefined,
                            }}
                            tabIndex={focusedHiddenIndex === hiddenIdx ? 0 : -1}
                            testId={
                              props.testId !== undefined
                                ? `${props.testId}-hidden-${hiddenKey}`
                                : undefined
                            }
                            type={hiddenItem.href === undefined ? "button" : undefined}
                          >
                            <TextPrimitive
                              as="span"
                              style={{
                                fontFamily:
                                  config.typography.fontFamily[config.typography.roles.ui].join(
                                    ", ",
                                  ),
                                fontSize: tokens.typography.sm.fontSize,
                                lineHeight: `${tokens.typography.sm.lineHeight}px`,
                                fontWeight: resolveFontWeight(config.typography.weights.medium),
                                color: schemeTokens.foreground,
                              }}
                            >
                              {hiddenItem.label}
                            </TextPrimitive>
                          </PressablePrimitive>
                        );
                      })}
                    </SurfaceFrame>
                  </MeasuredView>
                </Box>
              </PortalPrimitive>
            ) : null}

            {trailingItems.length > 0 ? renderSeparator() : null}
          </Box>
        ) : null}

        {trailingItems.map((item, idx) => {
          const isTerminal = idx === trailingItems.length - 1;
          return (
            <Box
              as="li"
              key={`trail-${getItemKey(item)}`}
              style={{
                display: "inline-flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["1.5"] ?? 6,
              }}
            >
              {renderBreadcrumbNode(item, isTerminal)}
              {!isTerminal ? renderSeparator() : null}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
