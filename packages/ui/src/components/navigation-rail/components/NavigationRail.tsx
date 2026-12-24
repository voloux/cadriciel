import { useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  IconSlot,
  MicroTextStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { NavigationRailController } from "../controllers/navigation_rail_controller.js";
import { NavigationRailStyleResolver } from "../styles/navigation_rail_style_resolver.js";
import { formatRailBadge } from "../utils/format_rail_badge.js";

import type { ReactElement } from "react";

import type { NavigationRailProps } from "../types/navigation_rail_props.js";
import type { NavigationRailState } from "../types/navigation_rail_state.js";

export function NavigationRail(props: NavigationRailProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const itemRefs = useRef<unknown[]>([]);
  const listRef = useRef<unknown>(null);
  const [activePillEl, setActivePillEl] = useState<unknown>(null);

  const tone = props.tone ?? "brand";
  const modelOptions = {
    items: props.items,
    activeId: props.activeId,
    expanded: props.expanded,
    defaultExpanded: props.defaultExpanded,
  };

  const [state, controller] = useMvcController<NavigationRailState, NavigationRailController>(
    () => new NavigationRailController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );

  const isControlledExpanded = props.expanded !== undefined;
  const isExpanded = state.expanded;

  const indicator = useSlidingIndicator({
    containerRef: listRef,
    activeElement: state.activeIndex >= 0 ? activePillEl : null,
    orientation: "vertical",
    reducedMotion: isMotionReduced,
  });

  const { activeId, items, onExpandedChange, onSelect } = props;
  const canSwipeExpand = !isControlledExpanded || onExpandedChange !== undefined;

  const edgeSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: canSwipeExpand,
    allowPositive: !isExpanded,
    allowNegative: isExpanded,
    onSwipeCommit: (dir) => {
      controller.handleSwipeCommit(dir, { onExpandedChange, onHaptic: tactile.trigger });
    },
  });

  const containerStyle = useMemo(
    () =>
      NavigationRailStyleResolver.resolveContainerStyle({
        isExpanded,
        isMotionReduced,
        tokens,
        style: props.style,
      }),
    [isExpanded, isMotionReduced, tokens, props.style],
  );
  const weights = NavigationRailStyleResolver.resolveFontWeights(config);
  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const badgeHeight = MicroTextStyleResolver.resolvePillHeight(tokens, 18);

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Navigation rail"}
      as="nav"
      id={props.id}
      onLostPointerCapture={
        canSwipeExpand
          ? (event) => {
              edgeSwipe.handlers.onLostPointerCapture({
                pointerId: event.pointerId ?? 0,
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              });
            }
          : undefined
      }
      onPointerCancel={
        canSwipeExpand
          ? (event) => {
              edgeSwipe.handlers.onPointerCancel({
                pointerId: event.pointerId ?? 0,
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              });
            }
          : undefined
      }
      onPointerDown={
        canSwipeExpand
          ? (event) => {
              edgeSwipe.handlers.onPointerDown({
                pointerId: event.pointerId ?? 0,
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              });
            }
          : undefined
      }
      onPointerMove={
        canSwipeExpand
          ? (event) => {
              edgeSwipe.handlers.onPointerMove({
                pointerId: event.pointerId ?? 0,
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              });
            }
          : undefined
      }
      onPointerUp={
        canSwipeExpand
          ? (event) => {
              edgeSwipe.handlers.onPointerUp({
                pointerId: event.pointerId ?? 0,
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              });
            }
          : undefined
      }
      ref={props.ref}
      style={{
        ...containerStyle,
        touchAction: canSwipeExpand ? "pan-y" : containerStyle.touchAction,
      }}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis="soft"
        padding={NavigationRailStyleResolver.resolvePadding(tokens, isExpanded)}
        radius={tokens.radii.none}
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: isExpanded ? "stretch" : "center",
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
            alignItems: isExpanded ? "stretch" : "center",
            gap: tokens.spacing["3"] ?? 12,
            width: "100%",
          }}
        >
          {props.headerSlot !== undefined ? (
            <Box
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: isExpanded ? "flex-start" : "center",
                paddingBlock: tokens.spacing["1"] ?? 4,
              }}
              testId={props.testId !== undefined ? `${props.testId}-header` : undefined}
            >
              {props.headerSlot}
            </Box>
          ) : null}

          <Box
            as="ul"
            ref={listRef}
            style={{
              position: "relative",
              margin: 0,
              padding: 0,
              listStyle: "none",
              display: "flex",
              flexDirection: "column",
              alignItems: isExpanded ? "stretch" : "center",
              gap: 0,
              width: "100%",
            }}
          >
            {indicator.ready && indicator.rect !== null && state.activeIndex >= 0 ? (
              <SurfaceFrame
                distinct
                emphasis="soft"
                radius={isExpanded ? tokens.radii.lg : tokens.radii.full}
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
            {items.map((item, idx) => {
              const isActive = item.id === activeId;
              const isDisabled = item.disabled === true;
              const isTabTarget =
                state.activeIndex >= 0 ? isActive : idx === state.firstEnabledIndex;
              const badgeText = formatRailBadge(item.badge);
              const iconNode =
                isActive && item.activeIcon !== undefined ? item.activeIcon : item.icon;
              const foreground = isActive
                ? schemeTokens.ramps[tone].step11
                : schemeTokens.foregroundMuted;
              const badge =
                badgeText !== null ? (
                  <TextPrimitive
                    as="span"
                    style={{
                      // With only icons showing, the badge hangs on the icon's top corner and a
                      // longer count grows away from it.
                      ...(isExpanded
                        ? {}
                        : {
                            position: "absolute",
                            top: -1,
                            insetInlineStart: "50%",
                            marginInlineStart: 2,
                          }),
                      minWidth: badgeHeight,
                      height: badgeHeight,
                      paddingInline: 5,
                      borderRadius: tokens.radii.full,
                      backgroundColor: schemeTokens.ramps[tone].step9,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxSizing: "border-box",
                    }}
                    testId={
                      props.testId !== undefined ? `${props.testId}-badge-${item.id}` : undefined
                    }
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily: uiFontFamily,
                        ...MicroTextStyleResolver.resolve(tokens),
                        fontWeight: weights.semibold,
                        fontVariantNumeric: "tabular-nums",
                        color: schemeTokens.ramps[tone].onSolid,
                      }}
                    >
                      {badgeText}
                    </TextPrimitive>
                  </TextPrimitive>
                ) : null;

              return (
                <Box
                  as="li"
                  key={item.id}
                  style={{
                    position: "relative",
                    zIndex: 1,
                    width: "100%",
                    display: "flex",
                    justifyContent: isExpanded ? "flex-start" : "center",
                  }}
                >
                  <PressablePrimitive
                    ariaCurrent={isActive ? "page" : undefined}
                    ariaLabel={item.label}
                    disabled={isDisabled}
                    href={item.href}
                    onKeyDown={(event) => {
                      controller.handleKeyDown(idx, event, {
                        itemNodes: itemRefs.current,
                        onSelect,
                        onHaptic: tactile.trigger,
                      });
                    }}
                    onPress={() => {
                      controller.selectItem(item.id, item.disabled, {
                        onSelect,
                        onHaptic: tactile.trigger,
                      });
                    }}
                    onPressIn={() => {
                      if (!isDisabled) {
                        controller.setPressedId(item.id);
                      }
                    }}
                    onPressOut={() => {
                      controller.clearPressedId(item.id);
                    }}
                    ref={(node) => {
                      itemRefs.current[idx] = node;
                      if (isExpanded && isActive && node !== null) {
                        setActivePillEl(node);
                      }
                    }}
                    style={{
                      position: "relative",
                      display: "flex",
                      flexDirection: isExpanded ? "row" : "column",
                      alignItems: "center",
                      justifyContent: isExpanded ? "flex-start" : "center",
                      gap: isExpanded ? (tokens.spacing["3"] ?? 12) : (tokens.spacing["1"] ?? 4),
                      width: "100%",
                      minHeight: isExpanded ? tokens.controlHeights.md : 56,
                      paddingInline: isExpanded ? (tokens.spacing["3"] ?? 12) : 0,
                      paddingBlock: tokens.spacing["1.5"] ?? 6,
                      borderRadius: tokens.radii.lg,
                      borderWidth: 0,
                      backgroundColor:
                        isExpanded && isActive && !indicator.ready
                          ? TonalFillResolver.resolve(schemeTokens, "subtle", tone)
                          : "transparent",
                      color: foreground,
                      opacity: isDisabled ? config.interaction.disabledOpacity : 1,
                      boxSizing: "border-box",
                      transform:
                        state.pressedId === item.id && !isMotionReduced
                          ? `scale(${String(config.interaction.press.scale)})`
                          : "scale(1)",
                      transition: !isMotionReduced
                        ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                        : undefined,
                    }}
                    tabIndex={isTabTarget ? 0 : -1}
                    testId={
                      props.testId !== undefined ? `${props.testId}-item-${item.id}` : undefined
                    }
                    type={item.href === undefined ? "button" : undefined}
                  >
                    <TextPrimitive
                      as="span"
                      ref={(node) => {
                        if (!isExpanded && isActive && node !== null) {
                          setActivePillEl(node);
                        }
                      }}
                      style={{
                        position: "relative",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        minWidth: isExpanded ? 24 : 48,
                        height: 32,
                        borderRadius: tokens.radii.full,
                        backgroundColor:
                          !isExpanded && isActive && !indicator.ready
                            ? TonalFillResolver.resolve(schemeTokens, "subtle", tone)
                            : "transparent",
                        transition: !isMotionReduced
                          ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), min-width var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                          : undefined,
                      }}
                      testId={
                        props.testId !== undefined && isActive
                          ? `${props.testId}-pill-${item.id}`
                          : undefined
                      }
                    >
                      <IconSlot color={foreground} icon={iconNode} size={20} />
                      {isExpanded ? null : badge}
                    </TextPrimitive>

                    <TextPrimitive
                      as="span"
                      numberOfLines={1}
                      style={{
                        fontFamily: uiFontFamily,
                        fontSize: isExpanded
                          ? tokens.typography.sm.fontSize
                          : tokens.typography.xs.fontSize,
                        lineHeight: isExpanded
                          ? `${tokens.typography.sm.lineHeight}px`
                          : `${tokens.typography.xs.lineHeight}px`,
                        fontWeight: isActive ? weights.semibold : weights.medium,
                        color: foreground,
                        ...(isExpanded
                          ? { flex: 1, minWidth: 0 }
                          : {
                              maxWidth:
                                NavigationRailStyleResolver.resolveCollapsedLabelMaxWidth(tokens),
                            }),
                        opacity: 1,
                        ...UiLabelStyleResolver.resolve(config),
                        transition: !isMotionReduced
                          ? "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard), color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
                          : undefined,
                      }}
                    >
                      {item.label}
                    </TextPrimitive>

                    {isExpanded ? badge : null}
                  </PressablePrimitive>
                </Box>
              );
            })}
          </Box>
        </Box>

        {props.footerSlot !== undefined ? (
          <Box
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: isExpanded ? "flex-start" : "center",
              paddingBlock: tokens.spacing["1"] ?? 4,
              width: "100%",
            }}
            testId={props.testId !== undefined ? `${props.testId}-footer` : undefined}
          >
            {props.footerSlot}
          </Box>
        ) : null}
      </SurfaceFrame>
    </Box>
  );
}
