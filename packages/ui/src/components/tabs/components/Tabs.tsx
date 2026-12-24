import { useId, useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  FontWeightStyleResolver,
  IconSlot,
  NoJitterLabel,
  TextSlot,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { TabsController } from "../controllers/tabs_controller.js";
import { TabsStyleResolver } from "../styles/tabs_style_resolver.js";

import type { ReactElement } from "react";

import type { TabsProps } from "../types/tabs_props.js";
import type { TabsState } from "../types/tabs_state.js";

export function Tabs<TValue extends string = string>(props: TabsProps<TValue>): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const generatedId = useId();
  const baseId = props.id ?? generatedId;

  const tabRefs = useRef<unknown[]>([]);
  const tabListRef = useRef<unknown>(null);
  const [activeTabEl, setActiveTabEl] = useState<unknown>(null);

  const dragConfig = config.interaction.dragAndDrop;
  const canReorder = props.reorderable === true && dragConfig.enabled;
  const { onChange: propOnChange, onReorder: propOnReorder, items: propItems } = props;

  const onChange = useMemo((): ((value: string) => void) | undefined => {
    if (propOnChange === undefined) {
      return undefined;
    }
    return (nextValue: string): void => {
      const matched = propItems.find((item) => item.value === nextValue);
      if (matched !== undefined) {
        propOnChange(matched.value);
      }
    };
  }, [propItems, propOnChange]);

  const onReorder = useMemo((): ((nextOrder: readonly string[]) => void) | undefined => {
    if (propOnReorder === undefined) {
      return undefined;
    }
    return (nextOrder: readonly string[]): void => {
      const mapped: TValue[] = [];
      for (const val of nextOrder) {
        const matched = propItems.find((item) => item.value === val);
        if (matched !== undefined) {
          mapped.push(matched.value);
        }
      }
      propOnReorder(mapped);
    };
  }, [propItems, propOnReorder]);

  const itemDescriptors = useMemo(
    () => props.items.map((item) => ({ value: item.value, disabled: item.disabled })),
    [props.items],
  );

  const [state, controller] = useMvcController<TabsState, TabsController>(
    () =>
      new TabsController({
        items: itemDescriptors,
        value: props.value,
        defaultValue: props.defaultValue,
      }),
    (ctrl) => {
      ctrl.syncOptions({
        items: itemDescriptors,
        value: props.value,
        defaultValue: props.defaultValue,
      });
    },
  );

  const items = useMemo(
    () => controller.resolveOrderedItems(props.items, state.orderedValues),
    [controller, props.items, state.orderedValues],
  );

  const variant = props.variant ?? config.defaults.tabs.variant;
  const orientation = props.orientation ?? "horizontal";
  const isVertical = orientation === "vertical";
  const isRtl = direction === "rtl";
  const tone = props.tone ?? "brand";
  const fullWidth = props.fullWidth === true;
  const semiboldWeight = FontWeightStyleResolver.resolve(config.typography.weights.semibold);

  const indicator = useSlidingIndicator({
    containerRef: tabListRef,
    activeElement: state.activeIndex >= 0 ? activeTabEl : null,
    orientation,
    reducedMotion: isMotionReduced,
  });

  const panelSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: props.swipeable === true && !isVertical && items.length > 1,
    allowPositive: true,
    allowNegative: true,
    onSwipeCommit: (dir) => {
      controller.handleSwipeCommit(dir, onChange, tactile.trigger);
    },
  });

  const containerStyle = useMemo(
    () =>
      TabsStyleResolver.resolveContainerStyle({
        isVertical,
        fullWidth,
        tokens,
        style: props.style,
      }),
    [isVertical, fullWidth, tokens, props.style],
  );

  const segmentedGeometry = TabsStyleResolver.resolveSegmentedGeometry({ config, tokens });
  const trackStyle = TabsStyleResolver.resolveTrackStyle(fullWidth);
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const lineWidth = Math.max(2, BorderStyleResolver.resolveWidth(tokens));

  const tabButtons = items.map((item, idx) => {
    const isSelected = idx === state.activeIndex;
    const isDisabled = item.disabled === true;
    const isHovered = state.hoveredValue === item.value && !isDisabled;
    const isTabTarget = state.activeIndex >= 0 ? isSelected : idx === state.firstEnabledIndex;
    const tabId = `${baseId}-tab-${item.value}`;
    const panelId = `${baseId}-panel-${item.value}`;
    const isDraggingThis = state.dragVisual?.draggingValue === item.value;
    const isDropTarget = state.dragVisual?.overIndex === idx && !isDraggingThis;

    const visuals = TabsStyleResolver.resolveTabVisuals({
      variant,
      tone,
      isSelected,
      isHovered,
      isDisabled,
      isVertical,
      isDraggingThis,
      isDropTarget,
      indicatorReady: indicator.ready,
      segmentedRadius: segmentedGeometry.radius,
      config,
      tokens,
      schemeTokens,
    });

    const buttonEl = (
      <PressablePrimitive
        ariaControls={isSelected && item.content !== undefined ? panelId : undefined}
        ariaSelected={isSelected}
        disabled={isDisabled}
        focusRing="inside"
        id={tabId}
        key={canReorder ? undefined : item.value}
        onHoverIn={() => {
          controller.setHoveredValue(item.value, item.disabled);
        }}
        onHoverOut={() => {
          controller.clearHoveredValue(item.value);
        }}
        onKeyDown={(event) => {
          controller.handleKeyDown(idx, event, {
            canReorder,
            orientation,
            isRtl,
            tabNodes: tabRefs.current,
            onChange,
            onReorder,
            onTactile: tactile.trigger,
          });
        }}
        onPress={() => {
          controller.selectTab(item.value, onChange, tactile.trigger);
        }}
        ref={(node) => {
          tabRefs.current[idx] = node;
          if (isSelected && node !== null) {
            setActiveTabEl(node);
          }
        }}
        role="tab"
        style={{
          position: "relative",
          zIndex: 1,
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: isVertical ? "flex-start" : "center",
          gap: tokens.spacing["1.5"] ?? 6,
          flex: fullWidth && !isVertical ? 1 : undefined,
          minHeight:
            variant === "segmented" ? segmentedGeometry.tabMinHeight : tokens.controlHeights.sm,
          paddingInline: tokens.spacing["3"] ?? 12,
          paddingBlock:
            variant === "segmented" ? (tokens.spacing["1"] ?? 4) : (tokens.spacing["1.5"] ?? 6),
          borderWidth: 0,
          borderStyle: variant === "underline" ? "solid" : undefined,
          borderBottomWidth: variant === "underline" && !isVertical ? lineWidth : 0,
          borderBottomColor:
            variant === "underline" && !isVertical ? visuals.borderBottomColor : undefined,
          borderInlineEndWidth: variant === "underline" && isVertical ? lineWidth : 0,
          borderInlineEndColor:
            variant === "underline" && isVertical ? visuals.borderInlineEndColor : undefined,
          ...visuals.cornerStyle,
          backgroundColor: visuals.backgroundColor,
          color: visuals.textColor,
          opacity: visuals.opacity,
          whiteSpace: "nowrap",
          boxSizing: "border-box",
          transition: !isMotionReduced
            ? "color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
            : undefined,
        }}
        tabIndex={isTabTarget ? 0 : -1}
        testId={props.testId !== undefined ? `${props.testId}-tab-${item.value}` : undefined}
        type="button"
      >
        {item.icon !== undefined ? (
          <TextPrimitive as="span" style={{ display: "inline-flex", alignItems: "center" }}>
            <IconSlot color={visuals.textColor} icon={item.icon} size={14} />
          </TextPrimitive>
        ) : null}

        {config.typography.preventWeightShift && typeof item.label === "string" ? (
          <NoJitterLabel
            active={isSelected}
            label={item.label}
            reserveWeight={semiboldWeight}
            style={{
              fontFamily,
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${tokens.typography.sm.lineHeight}px`,
              fontWeight: visuals.labelFontWeight,
              color: visuals.textColor,
              ...UiLabelStyleResolver.resolve(config),
            }}
          />
        ) : (
          <TextSlot
            content={item.label}
            style={{
              fontFamily,
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${tokens.typography.sm.lineHeight}px`,
              fontWeight: visuals.labelFontWeight,
              color: visuals.textColor,
              ...UiLabelStyleResolver.resolve(config),
            }}
          />
        )}

        {item.badge !== undefined ? (
          <TextSlot
            content={String(item.badge)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minWidth: 18,
              height: 18,
              paddingInline: 5,
              borderRadius: tokens.radii.full,
              backgroundColor: visuals.badgeBg,
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: 1,
              fontWeight: visuals.badgeFontWeight,
              fontVariantNumeric: "tabular-nums",
              color: visuals.badgeColor,
              boxSizing: "border-box",
            }}
          />
        ) : null}
      </PressablePrimitive>
    );

    if (!canReorder) {
      return buttonEl;
    }

    return (
      <Box
        key={item.value}
        onLostPointerCapture={(event) => {
          controller.handleDragPointerEnd(event, false, { onReorder, onTactile: tactile.trigger });
        }}
        onPointerCancel={(event) => {
          controller.handleDragPointerEnd(event, false, { onReorder, onTactile: tactile.trigger });
        }}
        onPointerDown={(event) => {
          controller.handleDragPointerDown(idx, item.value, event, { canReorder, isVertical });
        }}
        onPointerMove={(event) => {
          controller.handleDragPointerMove(event, {
            canReorder,
            isVertical,
            activationDistancePx: dragConfig.activationDistancePx,
            tabNodes: tabRefs.current,
            onReorder,
            onTactile: tactile.trigger,
          });
        }}
        onPointerUp={(event) => {
          controller.handleDragPointerEnd(event, true, { onReorder, onTactile: tactile.trigger });
        }}
        style={{
          display: "inline-flex",
          flex: fullWidth && !isVertical ? 1 : undefined,
          cursor: isDraggingThis ? "grabbing" : "grab",
          touchAction: "none",
          ...visuals.dropPreviewStyle,
        }}
      >
        {buttonEl}
      </Box>
    );
  });

  const indicatorRadius = variant === "segmented" ? segmentedGeometry.radius : tokens.radii.full;
  const indicatorEmphasis = variant === "segmented" ? "solid" : "soft";

  let indicatorElement: ReactElement | null = null;
  if (indicator.ready && indicator.rect !== null && state.activeIndex >= 0) {
    if (variant === "underline") {
      indicatorElement = (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            pointerEvents: "none",
            zIndex: 0,
            backgroundColor: "transparent",
            transform: indicator.indicatorStyle.transform,
            width: indicator.rect.width,
            height: indicator.rect.height,
            transition: indicator.indicatorStyle.transition,
          }}
          testId={props.testId !== undefined ? `${props.testId}-indicator` : undefined}
        >
          <Box
            ariaHidden
            style={{
              position: "absolute",
              ...(isVertical
                ? { top: 0, bottom: 0, insetInlineEnd: 0, width: lineWidth }
                : { left: 0, right: 0, bottom: 0, height: lineWidth }),
              backgroundColor: schemeTokens.ramps[tone].step9,
              borderRadius: tokens.radii.full,
            }}
          />
        </Box>
      );
    } else {
      indicatorElement = (
        <SurfaceFrame
          distinct
          emphasis={indicatorEmphasis}
          radius={indicatorRadius}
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
      );
    }
  }

  const tabListInner = (
    <Box
      ariaLabel={props.ariaLabel ?? "Tabs"}
      ariaOrientation={orientation}
      ref={tabListRef}
      role="tablist"
      style={{
        position: "relative",
        display: "flex",
        flexDirection: isVertical ? "column" : "row",
        alignItems: isVertical ? "stretch" : "center",
        gap: variant === "segmented" ? 0 : (tokens.spacing["1"] ?? 4),
        borderWidth: 0,
        borderStyle: variant === "underline" ? "solid" : undefined,
        borderBottomWidth:
          variant === "underline" && !isVertical ? BorderStyleResolver.resolveWidth(tokens) : 0,
        borderBottomColor:
          variant === "underline" && !isVertical ? schemeTokens.borderSubtle : undefined,
        borderInlineEndWidth:
          variant === "underline" && isVertical ? BorderStyleResolver.resolveWidth(tokens) : 0,
        borderInlineEndColor:
          variant === "underline" && isVertical ? schemeTokens.borderSubtle : undefined,
        overflowX: isVertical ? undefined : "auto",
        width: fullWidth && !isVertical ? "100%" : undefined,
      }}
      testId={props.testId !== undefined ? `${props.testId}-tablist` : undefined}
    >
      {indicatorElement}
      {tabButtons}
    </Box>
  );

  let tabListElement: ReactElement = tabListInner;
  if (variant === "segmented") {
    tabListElement = (
      <SurfaceFrame
        emphasis="soft"
        padding={segmentedGeometry.padding}
        radius={segmentedGeometry.trackRadius}
        style={trackStyle}
        tier="recessed"
        tone="neutral"
      >
        {tabListInner}
      </SurfaceFrame>
    );
  } else if (variant === "glass") {
    tabListElement = (
      <SurfaceFrame
        emphasis="glass"
        padding={segmentedGeometry.padding}
        radius={tokens.radii.full}
        style={trackStyle}
        tier="floating"
        tone="neutral"
      >
        {tabListInner}
      </SurfaceFrame>
    );
  }

  const activeItem = state.activeIndex >= 0 ? items[state.activeIndex] : undefined;
  const panelAnimation = TabsStyleResolver.resolvePanelAnimation(
    isMotionReduced,
    state.panelDirection,
  );

  return (
    <Box id={props.id} ref={props.ref} style={containerStyle} testId={props.testId}>
      {tabListElement}

      {activeItem !== undefined && activeItem.content !== undefined ? (
        <Box
          ariaLabelledBy={`${baseId}-tab-${activeItem.value}`}
          id={`${baseId}-panel-${activeItem.value}`}
          key={activeItem.value}
          onLostPointerCapture={
            props.swipeable === true
              ? (event) => {
                  panelSwipe.handlers.onLostPointerCapture({
                    pointerId: event.pointerId ?? 0,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    currentTarget: event.currentTarget,
                  });
                }
              : undefined
          }
          onPointerCancel={
            props.swipeable === true
              ? (event) => {
                  panelSwipe.handlers.onPointerCancel({
                    pointerId: event.pointerId ?? 0,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    currentTarget: event.currentTarget,
                  });
                }
              : undefined
          }
          onPointerDown={
            props.swipeable === true
              ? (event) => {
                  panelSwipe.handlers.onPointerDown({
                    pointerId: event.pointerId ?? 0,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    currentTarget: event.currentTarget,
                  });
                }
              : undefined
          }
          onPointerMove={
            props.swipeable === true
              ? (event) => {
                  panelSwipe.handlers.onPointerMove({
                    pointerId: event.pointerId ?? 0,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    currentTarget: event.currentTarget,
                  });
                }
              : undefined
          }
          onPointerUp={
            props.swipeable === true
              ? (event) => {
                  panelSwipe.handlers.onPointerUp({
                    pointerId: event.pointerId ?? 0,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    currentTarget: event.currentTarget,
                  });
                }
              : undefined
          }
          role="tabpanel"
          style={{
            flex: 1,
            borderRadius: tokens.radii.md,
            animation: panelAnimation,
            transform:
              panelSwipe.offsetPx !== 0
                ? `translate3d(${String(panelSwipe.offsetPx)}px, 0, 0)`
                : undefined,
            transition:
              panelSwipe.isSwiping || isMotionReduced
                ? "none"
                : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          tabIndex={0}
          testId={
            props.testId !== undefined ? `${props.testId}-panel-${activeItem.value}` : undefined
          }
        >
          {activeItem.content}
        </Box>
      ) : null}
    </Box>
  );
}
