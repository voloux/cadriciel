import { useCallback, useMemo, useState } from "react";

import { resolveLogicalDirection } from "@voloux/ui/core";
import { useHaptics, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  SafeAreaPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { renderTextSlot } from "../../../utils/render-text-slot.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis, SurfaceTier } from "@voloux/ui/surface";

import type { TopAppBarProps } from "../types/top-app-bar-props.js";

const TOP_BAR_SAFE_EDGES: ReadonlyArray<"top" | "left" | "right"> = ["top", "left", "right"];

export function TopAppBar(props: TopAppBarProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const systemReducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";
  const [backHovered, setBackHovered] = useState(false);

  const isScrolled = props.scrolled === true;
  const isLargeTitle = props.largeTitle === true;
  const showExpandedLargeTitle = isLargeTitle && !isScrolled;
  const isSticky = props.sticky ?? true;
  const useSafeArea = props.safeArea ?? config.layout.safeArea === "auto";
  const writingDirection = props.dir ?? (config.layout.direction === "rtl" ? "rtl" : "ltr");

  const backChevron =
    resolveLogicalDirection("start", writingDirection) === "left"
      ? "chevron-left"
      : "chevron-right";

  const { onBack } = props;
  const handleBack = useCallback((): void => {
    haptics.trigger("selection");
    if (onBack !== undefined) {
      onBack();
    }
  }, [haptics, onBack]);

  const scrolledEmphasis: SurfaceEmphasis =
    config.surface.material === "liquid-glass" || config.surface.material === "frosted"
      ? "glass"
      : "soft";

  const resolvedTier: SurfaceTier = isScrolled ? "floating" : "canvas";
  const resolvedEmphasis: SurfaceEmphasis = isScrolled ? scrolledEmphasis : "ghost";

  const headerStyle = useMemo((): PrimitiveStyle => {
    const transitionValue = !isMotionReduced
      ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard), backdrop-filter var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
      : undefined;

    const base: PrimitiveStyle = {
      position: isSticky ? "sticky" : "relative",
      top: isSticky ? 0 : undefined,
      zIndex: isSticky ? config.layout.zIndex.sticky : undefined,
      width: "100%",
      boxSizing: "border-box",
      borderWidth: 0,
      borderBottomWidth: isScrolled ? 1 : 0,
      borderStyle: isScrolled ? "solid" : undefined,
      borderBottomColor: isScrolled ? schemeTokens.borderSubtle : "transparent",
      transition: transitionValue,
    };

    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    isSticky,
    isScrolled,
    config.layout.zIndex.sticky,
    schemeTokens.borderSubtle,
    isMotionReduced,
    props.style,
  ]);

  const compactTitleVisible = !showExpandedLargeTitle;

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
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize,
            lineHeight: `${lineHeight}px`,
            fontWeight: resolveFontWeight(config.typography.weights.regular),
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
        {renderTextSlot(props.subtitle)}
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
      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: tokens.controlHeights.md,
          gap: tokens.spacing["3"] ?? 12,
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
              ariaLabel={props.backLabel ?? "Back"}
              onHoverIn={() => {
                setBackHovered(true);
              }}
              onHoverOut={() => {
                setBackHovered(false);
              }}
              onPress={handleBack}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: tokens.controlHeights.sm,
                height: tokens.controlHeights.sm,
                borderRadius: tokens.radii.full,
                borderWidth: 0,
                backgroundColor: backHovered ? schemeTokens.ramps.neutral.step3 : "transparent",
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
                    backHovered && !isMotionReduced
                      ? `translateX(${writingDirection === "rtl" ? 2 : -2}px)`
                      : "translateX(0)",
                  transition: !isMotionReduced
                    ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : undefined,
                }}
              >
                <Icon color={schemeTokens.foreground} name={backChevron} size={20} />
              </TextPrimitive>
            </PressablePrimitive>
          ) : null}

          {props.leading !== undefined ? (
            <Box style={{ display: "inline-flex", alignItems: "center", flexShrink: 0 }}>
              {props.leading}
            </Box>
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
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.lg.fontSize,
                    lineHeight: `${tokens.typography.lg.lineHeight}px`,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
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
                  {renderTextSlot(props.title)}
                </Box>
              )}

              {compactSubtitleNode}
            </Box>
          ) : null}
        </Box>

        {props.actions !== undefined ? (
          <Box
            style={{
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["2"] ?? 8,
              flexShrink: 0,
            }}
            testId={props.testId !== undefined ? `${props.testId}-actions` : undefined}
          >
            {props.actions}
          </Box>
        ) : null}
      </Box>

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
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.displaySm.fontSize,
                lineHeight: `${tokens.typography.displaySm.lineHeight}px`,
                fontWeight: resolveFontWeight(config.typography.weights.bold),
                color: schemeTokens.foreground,
              }}
              testId={props.testId !== undefined ? `${props.testId}-title` : undefined}
            >
              {props.title}
            </TextPrimitive>
          ) : (
            <Box testId={props.testId !== undefined ? `${props.testId}-title` : undefined}>
              {renderTextSlot(props.title)}
            </Box>
          )}

          {largeSubtitleNode}
        </Box>
      ) : null}
    </Box>
  );

  return (
    <SurfaceFrame
      ariaLabel={props.ariaLabel}
      as="header"
      emphasis={resolvedEmphasis}
      id={props.id}
      padding={0}
      radius={tokens.radii.none}
      ref={props.ref}
      style={headerStyle}
      testID={props.testId}
      tier={resolvedTier}
    >
      {useSafeArea ? (
        <SafeAreaPrimitive
          edges={TOP_BAR_SAFE_EDGES}
          testId={props.testId !== undefined ? `${props.testId}-safe-area` : undefined}
        >
          {barContent}
        </SafeAreaPrimitive>
      ) : (
        barContent
      )}
    </SurfaceFrame>
  );
}
