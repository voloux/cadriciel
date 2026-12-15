import { useCallback, useMemo, useRef, useState } from "react";

import { resolveLogicalDirection } from "@voloux/core";
import { useHaptics, useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { BreadcrumbItem } from "../types/breadcrumb-item.js";
import type { BreadcrumbsProps } from "../types/breadcrumbs-props.js";

interface BreadcrumbKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

const EMPTY_ITEMS: readonly BreadcrumbItem[] = [];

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
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const ellipsisRef = useRef<unknown>(null);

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

  useOutsidePress(ellipsisRef, handleCloseMenu, menuOpen);

  const handleToggleMenu = useCallback((): void => {
    haptics.trigger("selection");
    setMenuOpen((prev) => !prev);
  }, [haptics]);

  const handleMenuKeyDown = useCallback((event: BreadcrumbKeyEvent): void => {
    if (event.key === "Escape") {
      event.preventDefault();
      setMenuOpen(false);
    }
  }, []);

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
        <StructuralIcon color={schemeTokens.foregroundMuted} name={chevronName} size={14} />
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
            <Box ariaHidden style={{ display: "inline-flex", alignItems: "center" }}>
              {item.icon}
            </Box>
          ) : null}
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.sans.join(", "),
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
            haptics.trigger("selection");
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
            <Box ariaHidden style={{ display: "inline-flex", alignItems: "center" }}>
              {item.icon}
            </Box>
          ) : null}
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.sans.join(", "),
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
            fontFamily: config.typography.fontFamily.sans.join(", "),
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
            <PressablePrimitive
              ariaExpanded={menuOpen}
              ariaHasPopup="menu"
              ariaLabel={props.collapseLabel ?? "Show hidden breadcrumbs"}
              onKeyDown={handleMenuKeyDown}
              onPress={handleToggleMenu}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: 28,
                height: 24,
                paddingInline: tokens.spacing["1"] ?? 4,
                borderRadius: tokens.radii.sm,
                borderWidth: 0,
                backgroundColor: menuOpen ? schemeTokens.ramps.neutral.step3 : "transparent",
                color: schemeTokens.foregroundMuted,
              }}
              testId={props.testId !== undefined ? `${props.testId}-ellipsis` : undefined}
              type="button"
            >
              <StructuralIcon
                color={schemeTokens.foregroundMuted}
                name="more-horizontal"
                size={16}
              />
            </PressablePrimitive>

            {menuOpen ? (
              <Box
                onKeyDown={handleMenuKeyDown}
                role="menu"
                style={{
                  position: "absolute",
                  top: "100%",
                  left: 0,
                  marginTop: tokens.spacing["1"] ?? 4,
                  zIndex: config.layout.zIndex.popover,
                  minWidth: 160,
                  transformOrigin: writingDirection === "rtl" ? "top right" : "top left",
                  animation: !isMotionReduced
                    ? "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : undefined,
                }}
                testId={props.testId !== undefined ? `${props.testId}-ellipsis-menu` : undefined}
              >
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
                  {hiddenItems.map((hiddenItem) => (
                    <PressablePrimitive
                      href={hiddenItem.href}
                      key={`hidden-${getItemKey(hiddenItem)}`}
                      onPress={() => {
                        haptics.trigger("selection");
                        setMenuOpen(false);
                        if (hiddenItem.onPress !== undefined) {
                          hiddenItem.onPress();
                        }
                      }}
                      role="menuitem"
                      style={{
                        display: "flex",
                        flexDirection: "row",
                        alignItems: "center",
                        gap: tokens.spacing["2"] ?? 8,
                        paddingInline: tokens.spacing["2.5"] ?? 10,
                        paddingBlock: tokens.spacing["1.5"] ?? 6,
                        borderRadius: tokens.radii.md,
                        borderWidth: 0,
                        backgroundColor: "transparent",
                        color: schemeTokens.foreground,
                        textDecoration: "none",
                        textAlign: "left",
                      }}
                      testId={
                        props.testId !== undefined
                          ? `${props.testId}-hidden-${getItemKey(hiddenItem)}`
                          : undefined
                      }
                      type={hiddenItem.href === undefined ? "button" : undefined}
                    >
                      <TextPrimitive
                        as="span"
                        style={{
                          fontFamily: config.typography.fontFamily.sans.join(", "),
                          fontSize: tokens.typography.sm.fontSize,
                          lineHeight: `${tokens.typography.sm.lineHeight}px`,
                          fontWeight: resolveFontWeight(config.typography.weights.medium),
                          color: schemeTokens.foreground,
                        }}
                      >
                        {hiddenItem.label}
                      </TextPrimitive>
                    </PressablePrimitive>
                  ))}
                </SurfaceFrame>
              </Box>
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
