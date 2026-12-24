import { useCallback, useEffect, useMemo, useRef } from "react";

import { composeRefs, GesturePhysicsController, useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useFloatingPosition } from "../../../hooks/use-floating-position/index.js";
import { useOverflowMeasure } from "../../../hooks/use-overflow-measure/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { ButtonRadiusResolver, ComponentTokenOverrideResolver } from "../../../shared/index.js";
import { BreadcrumbsController } from "../controllers/breadcrumbs_controller.js";
import { BreadcrumbsStyleResolver } from "../styles/breadcrumbs_style_resolver.js";
import { getBreadcrumbItemKey } from "../utils/get_breadcrumb_item_key.js";

import type { ReactElement } from "react";

import type { BreadcrumbItem } from "../types/breadcrumb_item.js";
import type { BreadcrumbsProps } from "../types/breadcrumbs_props.js";
import type { BreadcrumbsState } from "../types/breadcrumbs_state.js";

export function Breadcrumbs(props: BreadcrumbsProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const navRef = useRef<unknown>(null);
  const ellipsisRef = useRef<unknown>(null);
  const ellipsisButtonRef = useRef<unknown>(null);
  const menuRef = useRef<unknown>(null);
  const hiddenItemRefs = useRef<unknown[]>([]);
  const outsidePressRefs = useMemo(() => [ellipsisRef, menuRef], []);

  const measuredFit = useOverflowMeasure({
    containerRef: navRef,
    itemCount: props.items.length,
    estimatedItemWidthPx: 110,
    overflowButtonWidthPx: 40,
    gapPx: tokens.spacing["1.5"] ?? 6,
    enabled: props.maxItems === undefined && props.items.length > 3,
  });
  const effectiveMaxItems =
    props.maxItems ?? (measuredFit < props.items.length ? Math.max(2, measuredFit) : undefined);

  const modelOptions = {
    items: props.items,
    maxItems: effectiveMaxItems,
    itemsBeforeCollapse: props.itemsBeforeCollapse,
    itemsAfterCollapse: props.itemsAfterCollapse,
  };

  const [state, controller] = useMvcController<BreadcrumbsState, BreadcrumbsController>(
    () => new BreadcrumbsController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );

  const writingDirection = props.dir ?? direction;
  const chevronName =
    GesturePhysicsController.resolveLogicalDirection("end", writingDirection) === "right"
      ? "chevron-right"
      : "chevron-left";

  const handleCloseMenu = useCallback((): void => {
    controller.closeMenu();
  }, [controller]);

  useOutsidePress(outsidePressRefs, handleCloseMenu, state.menuOpen);

  useEffect(() => {
    if (state.menuOpen) {
      controller.focusFirstHiddenItem(hiddenItemRefs.current);
    }
  }, [controller, state.menuOpen]);

  const floatingPosition = useFloatingPosition({
    open: state.menuOpen,
    anchorRect: state.anchorRect,
    floatingRect: state.floatingRect,
    placement: writingDirection === "rtl" ? "bottom-end" : "bottom-start",
    offset: tokens.spacing["1"] ?? 4,
    padding: 8,
  });

  const navStyle = useMemo(
    () => BreadcrumbsStyleResolver.resolveNavStyle(props.style),
    [props.style],
  );
  const weights = BreadcrumbsStyleResolver.resolveFontWeights(config);
  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const itemRadius = BreadcrumbsStyleResolver.resolveHiddenItemRadius(tokens);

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
      props.testId !== undefined ? `${props.testId}-item-${getBreadcrumbItemKey(item)}` : undefined;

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
              fontFamily: uiFontFamily,
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${tokens.typography.sm.lineHeight}px`,
              fontWeight: weights.semibold,
              color: schemeTokens.foreground,
            }}
          >
            {item.label}
          </TextPrimitive>
        </Box>
      );
    }

    if (item.href !== undefined || item.onPress !== undefined) {
      const itemKey = getBreadcrumbItemKey(item);
      const isHovered = state.hoveredKey === itemKey;
      const linkColor = isHovered ? schemeTokens.foreground : schemeTokens.foregroundMuted;
      return (
        <PressablePrimitive
          expandHitTarget
          href={item.href}
          onHoverIn={() => {
            controller.setHoveredKey(itemKey);
          }}
          onHoverOut={() => {
            controller.clearHoveredKey(itemKey);
          }}
          onPress={() => {
            controller.pressBreadcrumb(item, tactile.trigger);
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
              fontFamily: uiFontFamily,
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${tokens.typography.sm.lineHeight}px`,
              fontWeight: weights.medium,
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
            fontFamily: uiFontFamily,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${tokens.typography.sm.lineHeight}px`,
            fontWeight: weights.medium,
            color: schemeTokens.foregroundMuted,
          }}
        >
          {item.label}
        </TextPrimitive>
      </Box>
    );
  };

  const hasHidden = state.hiddenItems.length > 0;
  const lastOverallIndex = props.items.length - 1;

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Breadcrumb"}
      as="nav"
      dir={writingDirection}
      id={props.id}
      ref={composeRefs(props.ref, navRef)}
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
        {state.leadingItems.map((item, idx) => {
          const isTerminal = !hasHidden && idx === lastOverallIndex;
          return (
            <Box
              as="li"
              key={`lead-${getBreadcrumbItemKey(item)}`}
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
            <MeasuredView
              onMeasure={(rect) => {
                controller.setAnchorRect(rect);
              }}
              style={{ display: "inline-flex" }}
            >
              <PressablePrimitive
                ariaExpanded={state.menuOpen}
                ariaHasPopup="menu"
                ariaLabel={props.collapseLabel ?? messages.breadcrumbsOverflow}
                expandHitTarget
                onHoverIn={() => {
                  controller.setEllipsisHovered(true);
                }}
                onHoverOut={() => {
                  controller.setEllipsisHovered(false);
                }}
                onKeyDown={(event) => {
                  controller.handleMenuKeyDown(event, {
                    ellipsisButtonNode: ellipsisButtonRef.current,
                    hiddenItemNodes: hiddenItemRefs.current,
                    onHaptic: tactile.trigger,
                  });
                }}
                onPress={() => {
                  controller.toggleMenu(tactile.trigger);
                }}
                ref={ellipsisButtonRef}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minWidth: 28,
                  height: 24,
                  paddingInline: tokens.spacing["1"] ?? 4,
                  borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                  borderWidth: 0,
                  backgroundColor:
                    state.menuOpen || state.ellipsisHovered
                      ? TonalFillResolver.resolve(schemeTokens)
                      : "transparent",
                  color:
                    state.menuOpen || state.ellipsisHovered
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
                    state.menuOpen || state.ellipsisHovered
                      ? schemeTokens.foreground
                      : schemeTokens.foregroundMuted
                  }
                  name="three-dots"
                  size={16}
                />
              </PressablePrimitive>
            </MeasuredView>

            {state.menuOpen ? (
              <PortalPrimitive
                layer={config.layout.zIndex.popover}
                onRequestClose={handleCloseMenu}
                visible={state.menuOpen}
              >
                <Box
                  ariaLabel={props.collapseLabel ?? messages.breadcrumbsOverflow}
                  onKeyDown={(event) => {
                    controller.handleMenuKeyDown(event, {
                      ellipsisButtonNode: ellipsisButtonRef.current,
                      hiddenItemNodes: hiddenItemRefs.current,
                      onHaptic: tactile.trigger,
                    });
                  }}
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
                  <MeasuredView
                    onMeasure={(rect) => {
                      controller.setFloatingRect(rect);
                    }}
                  >
                    <SurfaceFrame
                      emphasis="glass"
                      padding={tokens.spacing["1"] ?? 4}
                      radius={ComponentTokenOverrideResolver.resolveRadius(
                        tokens,
                        "popoverRadius",
                        tokens.radii.lg,
                      )}
                      style={{ display: "flex", flexDirection: "column", gap: 0 }}
                      tier="floating"
                      tone="neutral"
                    >
                      {state.hiddenItems.map((hiddenItem, hiddenIdx) => {
                        const hiddenKey = getBreadcrumbItemKey(hiddenItem);
                        const isHiddenHovered = state.hoveredHiddenKey === hiddenKey;
                        return (
                          <PressablePrimitive
                            focusRing="inside"
                            href={hiddenItem.href}
                            key={`hidden-${hiddenKey}`}
                            onFocus={() => {
                              controller.setFocusedHiddenIndex(hiddenIdx);
                            }}
                            onHoverIn={() => {
                              controller.hoverHiddenItem(hiddenKey, hiddenIdx);
                            }}
                            onHoverOut={() => {
                              controller.clearHoveredHiddenKey(hiddenKey);
                            }}
                            onKeyDown={(event) => {
                              controller.handleMenuKeyDown(event, {
                                ellipsisButtonNode: ellipsisButtonRef.current,
                                hiddenItemNodes: hiddenItemRefs.current,
                                onHaptic: tactile.trigger,
                              });
                            }}
                            onPress={() => {
                              controller.pressHiddenBreadcrumb(hiddenItem, {
                                ellipsisButtonNode: ellipsisButtonRef.current,
                                onHaptic: tactile.trigger,
                              });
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
                                ? TonalFillResolver.resolve(schemeTokens)
                                : "transparent",
                              color: schemeTokens.foreground,
                              textDecoration: "none",
                              textAlign: "start",
                              transition: !isMotionReduced
                                ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                                : undefined,
                            }}
                            tabIndex={state.focusedHiddenIndex === hiddenIdx ? 0 : -1}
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
                                fontFamily: uiFontFamily,
                                fontSize: tokens.typography.sm.fontSize,
                                lineHeight: `${tokens.typography.sm.lineHeight}px`,
                                fontWeight: weights.medium,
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

            {state.trailingItems.length > 0 ? renderSeparator() : null}
          </Box>
        ) : null}

        {state.trailingItems.map((item, idx) => {
          const isTerminal = idx === state.trailingItems.length - 1;
          return (
            <Box
              as="li"
              key={`trail-${getBreadcrumbItemKey(item)}`}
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
