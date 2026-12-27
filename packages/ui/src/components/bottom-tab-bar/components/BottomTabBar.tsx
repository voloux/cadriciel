import { useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box, PressablePrimitive, SafeAreaPrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useLongPress } from "../../../hooks/use-long-press/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  IconSlot,
  MicroTextStyleResolver,
  MinimumWidth,
  PaintStyleResolver,
  PillRadiusResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { bottomSafeEdges } from "../constants/bottom_safe_edges.js";
import { BottomTabBarController } from "../controllers/bottom_tab_bar_controller.js";
import { BottomTabBarStyleResolver } from "../styles/bottom_tab_bar_style_resolver.js";
import { formatBottomTabBadge } from "../utils/format_bottom_tab_badge.js";

import type { ReactElement } from "react";

import type { BottomTabBarProps } from "../types/bottom_tab_bar_props.js";
import type { BottomTabBarState } from "../types/bottom_tab_bar_state.js";

export function BottomTabBar(props: BottomTabBarProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const tabRefs = useRef<unknown[]>([]);
  const tabListRef = useRef<unknown>(null);
  const [activeTabEl, setActiveTabEl] = useState<unknown>(null);

  const isFloating = props.floating === true;
  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const { activeTokens: schemeTokens } = useSurfaceContent({
    tier: isFloating ? "floating" : "raised",
    emphasis: isFloating ? "glass" : "soft",
    tone: "neutral",
    fill: given.fill,
  });
  const showLabels = props.showLabels ?? true;
  const useSafeArea = props.safeArea ?? config.layout.safeArea === "auto";
  const tone = props.tone ?? "brand";
  const isRtl = useVolouxContext().direction === "rtl";

  const modelOptions = { items: props.items, activeId: props.activeId };
  const [state, controller] = useMvcController<BottomTabBarState, BottomTabBarController>(
    () => new BottomTabBarController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );

  const indicator = useSlidingIndicator({
    containerRef: tabListRef,
    activeElement: state.activeIndex >= 0 ? activeTabEl : null,
    orientation: "horizontal",
    reducedMotion: isMotionReduced,
  });

  const { activeId, items, onLongPress, onReselect, onSelect } = props;

  const longPress = useLongPress({
    enabled: onLongPress !== undefined,
    onLongPress: () => {
      controller.handleLongPress(onLongPress);
    },
  });

  const navStyle = useMemo(
    () => BottomTabBarStyleResolver.resolveNavStyle({ isFloating, tokens, style: given.outer }),
    [isFloating, tokens, given.outer],
  );
  const weights = BottomTabBarStyleResolver.resolveFontWeights(config);
  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const badgeHeight = MicroTextStyleResolver.resolvePillHeight(tokens, 16);

  const tabListContent = (
    <SurfaceFrame
      emphasis={isFloating ? "glass" : "soft"}
      fill={given.fill}
      opaque
      padding={isFloating ? (tokens.spacing["1.5"] ?? 6) : (tokens.spacing["2"] ?? 8)}
      radius={isFloating ? tokens.radii.full : tokens.radii.none}
      style={PaintStyleResolver.apply(
        {
          width: isFloating ? "auto" : "100%",
          minWidth: 0,
          maxWidth: isFloating ? 480 : undefined,
          ...(isFloating
            ? {}
            : {
                borderWidth: 0,
                borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
                borderTopStyle: "solid",
                borderTopColor: BorderStyleResolver.resolveColor(
                  tokens,
                  schemeTokens,
                  schemeTokens.borderSubtle,
                ),
              }),
          boxSizing: "border-box",
        },
        given.paint,
      )}
      testID={props.testId !== undefined ? `${props.testId}-surface` : undefined}
      tier={isFloating ? "floating" : "raised"}
      tone="neutral"
    >
      <Box
        ariaLabel={props.ariaLabel ?? "Primary navigation"}
        ariaOrientation="horizontal"
        onLostPointerCapture={(event) => {
          controller.handlePointerEnd(event, longPress.handlers.onPointerUp);
        }}
        onPointerCancel={(event) => {
          controller.handlePointerEnd(event, longPress.handlers.onPointerUp);
        }}
        onPointerDown={(event) => {
          controller.handlePointerDown(event, {
            tabNodes: tabRefs.current,
            gesturesEnabled: config.interaction.gestures.enabled,
            onLongPressDown: longPress.handlers.onPointerDown,
          });
        }}
        onPointerMove={(event) => {
          controller.handlePointerMove(event, {
            tabListNode: tabListRef.current,
            tabNodes: tabRefs.current,
            indicatorWidth: indicator.rect?.width ?? null,
            gesturesEnabled: config.interaction.gestures.enabled,
            onSelect,
            onHaptic: tactile.trigger,
            onLongPressMove: longPress.handlers.onPointerMove,
          });
        }}
        onPointerUp={(event) => {
          controller.handlePointerEnd(event, longPress.handlers.onPointerUp);
        }}
        ref={tabListRef}
        role="tablist"
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-around",
          gap: tokens.spacing["1"] ?? 4,
          width: "100%",
          touchAction: config.interaction.gestures.enabled ? "pan-y" : undefined,
        }}
        testId={props.testId !== undefined ? `${props.testId}-tablist` : undefined}
      >
        {indicator.ready && indicator.rect !== null && state.activeIndex >= 0 ? (
          <SurfaceFrame
            distinct
            emphasis="soft"
            radius={isFloating ? tokens.radii.full : tokens.radii.md}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              boxSizing: "border-box",
              pointerEvents: "none",
              zIndex: 0,
              transform:
                state.scrubIndicatorX !== null
                  ? `translate3d(${String(state.scrubIndicatorX)}px, 0, 0)`
                  : indicator.indicatorStyle.transform,
              width: indicator.rect.width,
              height: indicator.rect.height,
              transition:
                state.scrubIndicatorX !== null ? "none" : indicator.indicatorStyle.transition,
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
          const isTabTarget = state.activeIndex >= 0 ? isActive : idx === state.firstEnabledIndex;
          const badgeText = formatBottomTabBadge(item.badge);
          const itemColor = isActive
            ? schemeTokens.ramps[tone].step11
            : schemeTokens.foregroundMuted;
          const iconNode = isActive && item.activeIcon !== undefined ? item.activeIcon : item.icon;

          return (
            <PressablePrimitive
              ariaLabel={item.ariaLabel ?? item.label}
              ariaSelected={isActive}
              disabled={isDisabled}
              key={item.id}
              onKeyDown={(event) => {
                controller.handleKeyDown(idx, event, {
                  isRtl,
                  tabNodes: tabRefs.current,
                  onSelect,
                  onHaptic: tactile.trigger,
                });
              }}
              onPress={() => {
                controller.pressTab(item.id, item.disabled, {
                  onSelect,
                  onReselect,
                  onHaptic: tactile.trigger,
                });
              }}
              ref={(node) => {
                tabRefs.current[idx] = node;
                if (isActive && node !== null) {
                  setActiveTabEl(node);
                }
              }}
              role="tab"
              style={{
                position: "relative",
                zIndex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                flexGrow: isFloating ? undefined : 1,
                flexShrink: 1,
                flexBasis: isFloating ? undefined : 0,
                minWidth: 0,
                minHeight: tokens.controlHeights.lg,
                // Docked tabs share the whole width, so their labels can use all of it.
                paddingInline: isFloating
                  ? (tokens.spacing["3"] ?? 12)
                  : (tokens.spacing["1"] ?? 4),
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderRadius: isFloating ? tokens.radii.full : tokens.radii.md,
                borderWidth: 0,
                backgroundColor:
                  isActive && !indicator.ready
                    ? TonalFillResolver.resolve(schemeTokens, "subtle", tone)
                    : "transparent",
                color: itemColor,
                opacity: isDisabled ? config.interaction.disabledOpacity : 1,
                transition: !isMotionReduced
                  ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : undefined,
              }}
              tabIndex={isTabTarget ? 0 : -1}
              testId={props.testId !== undefined ? `${props.testId}-tab-${item.id}` : undefined}
              type="button"
            >
              <TextPrimitive
                as="span"
                style={{
                  position: "relative",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  animation:
                    isActive && !isMotionReduced
                      ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                }}
              >
                <IconSlot color={itemColor} icon={iconNode} size="lg" />
                {badgeText !== null ? (
                  <TextPrimitive
                    as="span"
                    style={{
                      position: "absolute",
                      top: -TextScaleResolver.resolve(tokens, 6),
                      // Anchored by its start edge, so a longer count grows away from the icon.
                      insetInlineStart: TextScaleResolver.resolve(tokens, 12),
                      minWidth: badgeHeight,
                      height: badgeHeight,
                      paddingInline: 4,
                      borderRadius: PillRadiusResolver.resolveBadge(tokens),
                      backgroundColor: schemeTokens.ramps.danger.step9,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxSizing: "border-box",
                      animation: !isMotionReduced
                        ? "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                        : undefined,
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
                        color: schemeTokens.ramps.danger.onSolid,
                        ...UiLabelStyleResolver.resolveBadge(config),
                      }}
                    >
                      {badgeText}
                    </TextPrimitive>
                  </TextPrimitive>
                ) : null}
              </TextPrimitive>

              {showLabels ? (
                <TextPrimitive
                  as="span"
                  numberOfLines={1}
                  style={{
                    fontFamily: uiFontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${tokens.typography.xs.lineHeight}px`,
                    marginTop: tokens.spacing["0.5"] ?? 2,
                    fontWeight: isActive ? weights.semibold : weights.medium,
                    color: itemColor,
                    ...UiLabelStyleResolver.resolve(config),
                  }}
                >
                  {item.label}
                </TextPrimitive>
              ) : null}
              {isFloating ? <MinimumWidth width={64 - 2 * (tokens.spacing["3"] ?? 12)} /> : null}
            </PressablePrimitive>
          );
        })}
      </Box>
    </SurfaceFrame>
  );

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Primary navigation"}
      as="nav"
      id={props.id}
      ref={props.ref}
      style={navStyle}
      testId={props.testId}
    >
      {useSafeArea ? (
        <SafeAreaPrimitive
          edges={bottomSafeEdges}
          style={{ width: isFloating ? "auto" : "100%" }}
          testId={props.testId !== undefined ? `${props.testId}-safe-area` : undefined}
        >
          {tabListContent}
        </SafeAreaPrimitive>
      ) : (
        tabListContent
      )}
    </Box>
  );
}
