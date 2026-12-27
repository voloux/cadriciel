import { useMemo } from "react";

import { GesturePhysicsController, useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useHaptics, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MeasuredView,
  PressablePrimitive,
  SafeAreaPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useOverflowMeasure } from "../../../hooks/use-overflow-measure/index.js";
import {
  ButtonRadiusResolver,
  ControlLabelStyleResolver,
  HeadingTextStyleResolver,
  IconSlot,
  PaintStyleResolver,
  TextSlot,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { DropdownMenu } from "../../dropdown-menu/index.js";
import { topBarSafeEdges } from "../constants/top_bar_safe_edges.js";
import { TopAppBarController } from "../controllers/top_app_bar_controller.js";
import { TopAppBarStyleResolver } from "../styles/top_app_bar_style_resolver.js";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TopAppBarProps } from "../types/top_app_bar_props.js";

export function TopAppBar(props: TopAppBarProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const { direction } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const systemReducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";
  const [backInteraction, controller] = useMvcController<InteractionState, TopAppBarController>(
    () => new TopAppBarController(),
  );

  const isScrolled = props.scrolled === true;
  const surfaceProps = TopAppBarStyleResolver.resolveSurfaceProps(config, isScrolled);
  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const { activeTokens: schemeTokens } = useSurfaceContent({ ...surfaceProps, fill: given.fill });
  const isLargeTitle = props.largeTitle === true;
  const showExpandedLargeTitle = isLargeTitle && !isScrolled;
  const isSticky = props.sticky ?? true;
  const useSafeArea = props.safeArea ?? config.layout.safeArea === "auto";
  const writingDirection = props.dir ?? direction;
  const actionItems = props.actionItems ?? [];
  const { onBack } = props;
  const itemGap = tokens.spacing["2"] ?? 8;
  const groupGap = tokens.spacing["3"] ?? 12;
  const iconButtonSize = tokens.controlHeights.sm;
  const compactTitleVisible = !showExpandedLargeTitle;
  const actionKeys = actionItems.map(
    (item) => `${item.id}:${String(item.label)}:${String(tokens.typography.sm.fontSize)}`,
  );
  const overflow = useOverflowMeasure({
    itemKeys: actionKeys,
    fixedKeys: [
      ...(props.leading !== undefined ? ["leading"] : []),
      ...(props.actions !== undefined ? ["actions"] : []),
    ],
    fixedWidth:
      groupGap +
      (onBack !== undefined ? iconButtonSize + itemGap : 0) +
      (props.leading !== undefined ? itemGap : 0) +
      (props.actions !== undefined ? itemGap : 0) +
      // A long title ends in an ellipsis, but keeps room for its first word.
      (compactTitleVisible ? 6 * tokens.typography.md.fontSize : 0),
    gap: itemGap,
    overflowButtonWidth: iconButtonSize,
  });
  const visibleActionItems = actionItems.slice(0, overflow.visibleCount);
  const overflowActionItems = actionItems.slice(overflow.visibleCount);
  // Actions show their natural width, unless the only one that is left has to shrink.
  const actionShrinkStyle: PrimitiveStyle = overflow.isTight
    ? ControlLabelStyleResolver.WRAPPER
    : { flexShrink: 0 };

  const backChevron =
    GesturePhysicsController.resolveLogicalDirection("start", writingDirection) === "left"
      ? "chevron-left"
      : "chevron-right";

  const weights = TopAppBarStyleResolver.resolveFontWeights(config);
  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const headerStyle = useMemo(
    () => TopAppBarStyleResolver.resolveHeaderStyle({ isSticky, config, style: given.outer }),
    [isSticky, config, given.outer],
  );

  const renderSubtitle = (
    fontSize: number,
    lineHeight: number,
    truncate: boolean,
  ): ReactElement | null => {
    if (props.subtitle === undefined) {
      return null;
    }
    if (typeof props.subtitle === "string" || typeof props.subtitle === "number") {
      return (
        <TextPrimitive
          as="p"
          style={{
            margin: 0,
            fontFamily: uiFontFamily,
            fontSize,
            lineHeight: `${lineHeight}px`,
            fontWeight: weights.regular,
            color: schemeTokens.foregroundMuted,
            overflow: truncate ? "hidden" : undefined,
            textOverflow: truncate ? "ellipsis" : undefined,
            whiteSpace: truncate ? "nowrap" : undefined,
          }}
          testId={props.testId !== undefined ? `${props.testId}-subtitle` : undefined}
        >
          {props.subtitle}
        </TextPrimitive>
      );
    }
    return (
      <Box testId={props.testId !== undefined ? `${props.testId}-subtitle` : undefined}>
        <TextSlot content={props.subtitle} />
      </Box>
    );
  };

  const compactSubtitleNode = renderSubtitle(
    tokens.typography.xs.fontSize,
    tokens.typography.xs.lineHeight,
    true,
  );
  const largeSubtitleNode = renderSubtitle(
    tokens.typography.sm.fontSize,
    tokens.typography.sm.lineHeight,
    false,
  );

  const barContent = (
    <Box
      dir={writingDirection}
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        boxSizing: "border-box",
        paddingInline: tokens.spacing["4"] ?? 16,
        paddingBlock: tokens.spacing["2.5"] ?? 10,
        gap: showExpandedLargeTitle ? (tokens.spacing["2"] ?? 8) : 0,
      }}
    >
      <MeasuredView
        onMeasure={overflow.measureContainer}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: tokens.controlHeights.md,
          gap: groupGap,
        }}
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["2"] ?? 8,
            minWidth: 0,
            flex: 1,
          }}
        >
          {onBack !== undefined ? (
            <PressablePrimitive
              ariaLabel={props.backLabel ?? messages.previous}
              expandHitTarget
              onHoverIn={() => {
                controller.handleBackHoverIn();
              }}
              onHoverOut={() => {
                controller.handleBackHoverOut();
              }}
              onPress={() => {
                controller.handleBackPress({ onBack, onHaptic: haptics.trigger });
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: tokens.controlHeights.sm,
                height: tokens.controlHeights.sm,
                borderRadius: ButtonRadiusResolver.resolveRound(tokens, "sm"),
                borderWidth: 0,
                backgroundColor: backInteraction.hovered
                  ? TonalFillResolver.resolve(schemeTokens)
                  : "transparent",
                color: schemeTokens.foreground,
                flexShrink: 0,
                transition: !isMotionReduced
                  ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : undefined,
              }}
              testId={props.testId !== undefined ? `${props.testId}-back` : undefined}
              type="button"
            >
              <TextPrimitive
                as="span"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transform:
                    backInteraction.hovered && !isMotionReduced
                      ? `translateX(${writingDirection === "rtl" ? 2 : -2}px)`
                      : "translateX(0)",
                  transition: !isMotionReduced
                    ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : undefined,
                }}
              >
                <Icon
                  color={schemeTokens.foreground}
                  mirrorInRtl={false}
                  name={backChevron}
                  size="lg"
                />
              </TextPrimitive>
            </PressablePrimitive>
          ) : null}

          {props.leading !== undefined ? (
            <MeasuredView
              onMeasure={(rect) => {
                overflow.measureItem("leading", rect);
              }}
              style={{ display: "inline-flex", alignItems: "center", flexShrink: 0 }}
            >
              {props.leading}
            </MeasuredView>
          ) : null}

          {compactTitleVisible ? (
            <Box
              style={{
                display: "flex",
                flexDirection: "column",
                minWidth: 0,
                flex: 1,
                opacity: 1,
                transform: "translateY(0)",
                transition: !isMotionReduced
                  ? "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : undefined,
                animation:
                  isLargeTitle && !isMotionReduced
                    ? "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)"
                    : undefined,
              }}
            >
              {typeof props.title === "string" || typeof props.title === "number" ? (
                <TextPrimitive
                  as="h1"
                  style={{
                    margin: 0,
                    ...HeadingTextStyleResolver.resolve(config, tokens.typography.lg),
                    textWrap: undefined,
                    fontWeight: weights.semibold,
                    color: schemeTokens.foreground,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-title` : undefined}
                >
                  {props.title}
                </TextPrimitive>
              ) : (
                <Box testId={props.testId !== undefined ? `${props.testId}-title` : undefined}>
                  <TextSlot content={props.title} />
                </Box>
              )}

              {compactSubtitleNode}
            </Box>
          ) : null}
        </Box>

        {props.actions !== undefined || actionItems.length > 0 ? (
          <Box
            style={{
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              gap: itemGap,
              ...actionShrinkStyle,
            }}
            testId={props.testId !== undefined ? `${props.testId}-actions` : undefined}
          >
            {props.actions !== undefined ? (
              <MeasuredView
                onMeasure={(rect) => {
                  overflow.measureItem("actions", rect);
                }}
                style={{
                  display: "inline-flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: itemGap,
                  flexShrink: 0,
                }}
              >
                {props.actions}
              </MeasuredView>
            ) : null}
            {visibleActionItems.map((item, index) => (
              <MeasuredView
                key={item.id}
                measureKey={actionKeys[index]}
                onMeasure={(rect) => {
                  overflow.measureItem(actionKeys[index] ?? item.id, rect);
                }}
                style={{ display: "inline-flex", ...actionShrinkStyle }}
              >
                <PressablePrimitive
                  disabled={item.disabled === true}
                  onPress={() => {
                    item.onSelect?.();
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    ...ControlLabelStyleResolver.WRAPPER,
                    gap: tokens.spacing["1.5"] ?? 6,
                    minHeight: tokens.controlHeights.sm,
                    paddingInline: tokens.spacing["2.5"] ?? 10,
                    borderRadius: ButtonRadiusResolver.resolve(tokens),
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    color: schemeTokens.foreground,
                    fontFamily: uiFontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-action-${item.id}` : undefined
                  }
                  type="button"
                >
                  <IconSlot icon={item.icon} size="md" />
                  {item.label !== undefined ? (
                    <TextPrimitive
                      as="span"
                      numberOfLines={1}
                      style={UiLabelStyleResolver.resolveButton(config)}
                    >
                      {item.label}
                    </TextPrimitive>
                  ) : null}
                </PressablePrimitive>
              </MeasuredView>
            ))}
            {overflowActionItems.length > 0 ? (
              <DropdownMenu
                align="end"
                ariaLabel={messages.moreActions}
                items={overflowActionItems}
                testId={props.testId !== undefined ? `${props.testId}-overflow` : undefined}
                trigger={
                  <PressablePrimitive
                    ariaLabel={messages.moreActions}
                    expandHitTarget
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      width: iconButtonSize,
                      height: iconButtonSize,
                      borderRadius: ButtonRadiusResolver.resolveRound(tokens, "sm"),
                      borderWidth: 0,
                      backgroundColor: "transparent",
                      color: schemeTokens.foreground,
                    }}
                    type="button"
                  >
                    <Icon color={schemeTokens.foreground} name="three-dots" size="md" />
                  </PressablePrimitive>
                }
              />
            ) : null}
          </Box>
        ) : null}
      </MeasuredView>

      {showExpandedLargeTitle ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "column",
            gap: tokens.spacing["1"] ?? 4,
            paddingBottom: tokens.spacing["1"] ?? 4,
            opacity: 1,
            transform: "translateY(0)",
            transition: !isMotionReduced
              ? "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
              : undefined,
            animation: !isMotionReduced
              ? "vx-slide-down var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
              : undefined,
          }}
          testId={props.testId !== undefined ? `${props.testId}-large-title` : undefined}
        >
          {typeof props.title === "string" || typeof props.title === "number" ? (
            <TextPrimitive
              as="h1"
              style={{
                margin: 0,
                ...HeadingTextStyleResolver.resolve(config, tokens.typography.displaySm),
                fontWeight: weights.bold,
                color: schemeTokens.foreground,
              }}
              testId={props.testId !== undefined ? `${props.testId}-title` : undefined}
            >
              {props.title}
            </TextPrimitive>
          ) : (
            <Box testId={props.testId !== undefined ? `${props.testId}-title` : undefined}>
              <TextSlot content={props.title} />
            </Box>
          )}

          {largeSubtitleNode}
        </Box>
      ) : null}
    </Box>
  );

  return (
    <Box
      ariaLabel={props.ariaLabel}
      as="header"
      desktopDragRegion={props.desktopDragRegion}
      id={props.id}
      ref={props.ref}
      style={headerStyle}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis={surfaceProps.emphasis}
        fill={given.fill}
        padding={0}
        radius={tokens.radii.none}
        style={PaintStyleResolver.apply(
          TopAppBarStyleResolver.resolveBarStyle({ isScrolled, tokens, schemeTokens }),
          given.paint,
        )}
        tier={surfaceProps.tier}
      >
        {useSafeArea ? (
          <SafeAreaPrimitive
            edges={topBarSafeEdges}
            testId={props.testId !== undefined ? `${props.testId}-safe-area` : undefined}
          >
            {barContent}
          </SafeAreaPrimitive>
        ) : (
          barContent
        )}
      </SurfaceFrame>
    </Box>
  );
}
