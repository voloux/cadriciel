import { useCallback, useMemo, useState } from "react";

import { createPaginationWindow } from "@voloux/ui/core";
import { useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PaginationProps } from "../types/pagination-props.js";

interface PaginationWindowEntry {
  readonly key: string;
  readonly value: number | "ellipsis";
}

function buildKeyedWindow(
  items: ReadonlyArray<number | "ellipsis">,
): readonly PaginationWindowEntry[] {
  const entries: PaginationWindowEntry[] = [];
  let ellipsisCount = 0;

  for (const item of items) {
    if (item === "ellipsis") {
      ellipsisCount += 1;
      entries.push({
        key: ellipsisCount === 1 ? "ellipsis-start" : `ellipsis-${String(ellipsisCount)}`,
        value: "ellipsis",
      });
    } else {
      entries.push({ key: `page-${String(item)}`, value: item });
    }
  }

  return entries;
}

export function Pagination(props: PaginationProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [pressedKey, setPressedKey] = useState<string | null>(null);

  const safeTotalPages = Math.max(1, Math.floor(props.totalPages));
  const clampedPage = Math.max(1, Math.min(safeTotalPages, Math.floor(props.page)));
  const isDisabled = props.disabled === true;
  const isCompact = props.compact === true;
  const currentAriaValue = props.ariaCurrent ?? "page";

  const [jumpDraft, setJumpDraft] = useState("");
  const [jumpFocused, setJumpFocused] = useState(false);

  const { onPageChange, onPageSizeChange } = props;

  const goToPage = useCallback(
    (nextPage: number): void => {
      if (isDisabled) {
        return;
      }
      const bounded = Math.max(1, Math.min(safeTotalPages, Math.floor(nextPage)));
      if (bounded === clampedPage) {
        return;
      }
      haptics.trigger("selection");
      if (onPageChange !== undefined) {
        onPageChange(bounded);
      }
    },
    [isDisabled, safeTotalPages, clampedPage, haptics, onPageChange],
  );

  const handlePrevious = useCallback((): void => {
    goToPage(clampedPage - 1);
  }, [goToPage, clampedPage]);

  const handleNext = useCallback((): void => {
    goToPage(clampedPage + 1);
  }, [goToPage, clampedPage]);

  const handleJumpSubmit = useCallback(
    (rawValue: string): void => {
      const parsed = Number.parseInt(rawValue.trim(), 10);
      if (Number.isNaN(parsed)) {
        return;
      }
      goToPage(parsed);
      setJumpDraft("");
    },
    [goToPage],
  );

  const handlePageSizeSelect = useCallback(
    (size: number): void => {
      if (isDisabled) {
        return;
      }
      haptics.trigger("selection");
      if (onPageSizeChange !== undefined) {
        onPageSizeChange(size);
      }
    },
    [isDisabled, haptics, onPageSizeChange],
  );

  const windowEntries = useMemo(() => {
    const raw = createPaginationWindow({
      currentPage: clampedPage,
      totalPages: safeTotalPages,
      siblingCount: props.siblingCount,
      boundaryCount: props.boundaryCount,
    });
    return buildKeyedWindow(raw);
  }, [clampedPage, safeTotalPages, props.siblingCount, props.boundaryCount]);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const tone = props.tone ?? "brand";
  const isRtl = config.layout.direction === "rtl";
  const prevChevron = isRtl ? "chevron-right" : "chevron-left";
  const nextChevron = isRtl ? "chevron-left" : "chevron-right";
  const buttonSize = tokens.controlHeights.sm;
  let jumpState: "disabled" | "focus" | "rest" = "rest";
  if (isDisabled) {
    jumpState = "disabled";
  } else if (jumpFocused) {
    jumpState = "focus";
  }
  const canGoPrev = !isDisabled && clampedPage > 1;
  const canGoNext = !isDisabled && clampedPage < safeTotalPages;
  const pageSizeOptions = props.pageSizeOptions ?? [];

  const prevMotion = usePressMotion({
    pressed: pressedKey === "prev",
    hovered: hoveredKey === "prev",
    disabled: !canGoPrev,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion: isMotionReduced,
  });

  const nextMotion = usePressMotion({
    pressed: pressedKey === "next",
    hovered: hoveredKey === "next",
    disabled: !canGoNext,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion: isMotionReduced,
  });

  const pagePressMotion = usePressMotion({
    pressed: pressedKey?.startsWith("page-") === true,
    hovered: hoveredKey?.startsWith("page-") === true,
    disabled: isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion: isMotionReduced,
  });

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: tokens.spacing["2"] ?? 8,
      fontFamily,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, fontFamily, props.style]);

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Pagination"}
      as="nav"
      id={props.id}
      ref={props.ref}
      style={rootStyle}
      testId={props.testId}
    >
      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing["1"] ?? 4,
        }}
      >
        <PressablePrimitive
          ariaLabel="Previous page"
          disabled={!canGoPrev}
          onHoverIn={() => {
            if (canGoPrev) {
              setHoveredKey("prev");
            }
          }}
          onHoverOut={() => {
            setHoveredKey((prev) => (prev === "prev" ? null : prev));
            setPressedKey((prev) => (prev === "prev" ? null : prev));
          }}
          onPress={handlePrevious}
          onPressIn={() => {
            if (canGoPrev) {
              setPressedKey("prev");
            }
          }}
          onPressOut={() => {
            setPressedKey((prev) => (prev === "prev" ? null : prev));
          }}
          style={{
            display: "inline-flex",
            padding: 0,
            margin: 0,
            borderWidth: 0,
            backgroundColor: "transparent",
            opacity: prevMotion.opacity,
            transform: !isMotionReduced
              ? `translateY(${String(prevMotion.translateY)}px) scale(${String(prevMotion.scale)})`
              : undefined,
            transition: !isMotionReduced
              ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
              : undefined,
          }}
          testId={props.testId !== undefined ? `${props.testId}-prev` : undefined}
          type="button"
        >
          <SurfaceFrame
            as="span"
            emphasis="outline"
            radius={tokens.radii.sm}
            state={canGoPrev ? "rest" : "disabled"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minWidth: buttonSize,
              height: buttonSize,
              paddingInline: 6,
              boxSizing: "border-box",
            }}
            tier="base"
            tone="neutral"
          >
            <TextPrimitive
              as="span"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                transform:
                  hoveredKey === "prev" && canGoPrev && !isMotionReduced
                    ? `translateX(${isRtl ? 2 : -2}px)`
                    : "translateX(0)",
                transition: !isMotionReduced
                  ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : undefined,
              }}
            >
              <Icon name={prevChevron} size={14} />
            </TextPrimitive>
          </SurfaceFrame>
        </PressablePrimitive>

        {isCompact ? (
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${tokens.typography.sm.lineHeight}px`,
              fontWeight: resolveFontWeight(config.typography.weights.medium),
              fontVariantNumeric: "tabular-nums",
              color: schemeTokens.foreground,
              paddingInline: tokens.spacing["2"] ?? 8,
            }}
            testId={props.testId !== undefined ? `${props.testId}-compact-label` : undefined}
          >
            {`${String(clampedPage)} / ${String(safeTotalPages)}`}
          </TextPrimitive>
        ) : (
          windowEntries.map((entry) => {
            if (entry.value === "ellipsis") {
              return (
                <Box
                  ariaHidden
                  key={entry.key}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: buttonSize,
                    height: buttonSize,
                    color: schemeTokens.foregroundMuted,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-${entry.key}` : undefined}
                >
                  <Icon name="three-dots" size={14} />
                </Box>
              );
            }

            const pageNumber = entry.value;
            const isCurrent = pageNumber === clampedPage;
            const isPagePressed = pressedKey === entry.key;
            const isPageHovered = hoveredKey === entry.key;
            const pageScale = isPagePressed ? pagePressMotion.scale : 1;
            const pageLift = isPageHovered && !isPagePressed ? pagePressMotion.translateY : 0;

            return (
              <PressablePrimitive
                ariaCurrent={isCurrent ? currentAriaValue : undefined}
                ariaLabel={`Page ${String(pageNumber)}`}
                disabled={isDisabled}
                key={entry.key}
                onHoverIn={() => {
                  if (!isDisabled) {
                    setHoveredKey(entry.key);
                  }
                }}
                onHoverOut={() => {
                  setHoveredKey((prev) => (prev === entry.key ? null : prev));
                  setPressedKey((prev) => (prev === entry.key ? null : prev));
                }}
                onPress={() => {
                  goToPage(pageNumber);
                }}
                onPressIn={() => {
                  if (!isDisabled) {
                    setPressedKey(entry.key);
                  }
                }}
                onPressOut={() => {
                  setPressedKey((prev) => (prev === entry.key ? null : prev));
                }}
                style={{
                  display: "inline-flex",
                  padding: 0,
                  margin: 0,
                  borderWidth: 0,
                  backgroundColor: "transparent",
                  opacity: isPagePressed ? pagePressMotion.opacity : 1,
                  transform: !isMotionReduced
                    ? `translateY(${String(pageLift)}px) scale(${String(pageScale)})`
                    : undefined,
                  transition: !isMotionReduced
                    ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                    : undefined,
                }}
                testId={
                  props.testId !== undefined
                    ? `${props.testId}-page-${String(pageNumber)}`
                    : undefined
                }
                type="button"
              >
                <SurfaceFrame
                  as="span"
                  emphasis={isCurrent ? "solid" : "outline"}
                  radius={tokens.radii.sm}
                  state={isDisabled ? "disabled" : "rest"}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: buttonSize,
                    height: buttonSize,
                    paddingInline: 8,
                    boxSizing: "border-box",
                    animation:
                      isCurrent && !isMotionReduced
                        ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                        : undefined,
                    transition: !isMotionReduced
                      ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
                      : undefined,
                  }}
                  tier="base"
                  tone={isCurrent ? tone : "neutral"}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily,
                      fontSize: tokens.typography.sm.fontSize,
                      lineHeight: `${tokens.typography.sm.lineHeight}px`,
                      fontWeight: resolveFontWeight(
                        isCurrent
                          ? config.typography.weights.semibold
                          : config.typography.weights.regular,
                      ),
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {String(pageNumber)}
                  </TextPrimitive>
                </SurfaceFrame>
              </PressablePrimitive>
            );
          })
        )}

        <PressablePrimitive
          ariaLabel="Next page"
          disabled={!canGoNext}
          onHoverIn={() => {
            if (canGoNext) {
              setHoveredKey("next");
            }
          }}
          onHoverOut={() => {
            setHoveredKey((prev) => (prev === "next" ? null : prev));
            setPressedKey((prev) => (prev === "next" ? null : prev));
          }}
          onPress={handleNext}
          onPressIn={() => {
            if (canGoNext) {
              setPressedKey("next");
            }
          }}
          onPressOut={() => {
            setPressedKey((prev) => (prev === "next" ? null : prev));
          }}
          style={{
            display: "inline-flex",
            padding: 0,
            margin: 0,
            borderWidth: 0,
            backgroundColor: "transparent",
            opacity: nextMotion.opacity,
            transform: !isMotionReduced
              ? `translateY(${String(nextMotion.translateY)}px) scale(${String(nextMotion.scale)})`
              : undefined,
            transition: !isMotionReduced
              ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
              : undefined,
          }}
          testId={props.testId !== undefined ? `${props.testId}-next` : undefined}
          type="button"
        >
          <SurfaceFrame
            as="span"
            emphasis="outline"
            radius={tokens.radii.sm}
            state={canGoNext ? "rest" : "disabled"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minWidth: buttonSize,
              height: buttonSize,
              paddingInline: 6,
              boxSizing: "border-box",
            }}
            tier="base"
            tone="neutral"
          >
            <TextPrimitive
              as="span"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                transform:
                  hoveredKey === "next" && canGoNext && !isMotionReduced
                    ? `translateX(${isRtl ? -2 : 2}px)`
                    : "translateX(0)",
                transition: !isMotionReduced
                  ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : undefined,
              }}
            >
              <Icon name={nextChevron} size={14} />
            </TextPrimitive>
          </SurfaceFrame>
        </PressablePrimitive>
      </Box>

      {props.showJumpInput === true ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["1.5"] ?? 6,
          }}
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              color: schemeTokens.foregroundMuted,
            }}
          >
            Go to
          </TextPrimitive>
          <SurfaceFrame
            emphasis={config.defaults.input.emphasis}
            focused={jumpFocused}
            radius={tokens.radii.sm}
            state={jumpState}
            style={{
              display: "inline-flex",
              alignItems: "center",
              width: 56,
              height: buttonSize,
              paddingInline: 8,
              boxSizing: "border-box",
            }}
            tier="recessed"
            tone="neutral"
          >
            <TextInputPrimitive
              ariaLabel="Jump to page"
              disabled={isDisabled}
              inputMode="numeric"
              onBlur={() => {
                setJumpFocused(false);
              }}
              onChangeText={setJumpDraft}
              onFocus={() => {
                setJumpFocused(true);
              }}
              onSubmit={handleJumpSubmit}
              placeholder={String(clampedPage)}
              style={{
                width: "100%",
                borderWidth: 0,
                outline: "none",
                backgroundColor: "transparent",
                color: schemeTokens.foreground,
                fontFamily,
                fontSize: tokens.typography.sm.fontSize,
                fontVariantNumeric: "tabular-nums",
                textAlign: "center",
              }}
              testId={props.testId !== undefined ? `${props.testId}-jump-input` : undefined}
              value={jumpDraft}
            />
          </SurfaceFrame>
        </Box>
      ) : null}

      {pageSizeOptions.length > 0 ? (
        <Box
          ariaLabel="Items per page"
          role="group"
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["1"] ?? 4,
          }}
          testId={props.testId !== undefined ? `${props.testId}-page-sizes` : undefined}
        >
          {pageSizeOptions.map((option) => {
            const isSelected = props.pageSize === option;
            return (
              <PressablePrimitive
                ariaLabel={`${String(option)} per page`}
                ariaPressed={isSelected}
                disabled={isDisabled}
                key={`size-${String(option)}`}
                onPress={() => {
                  handlePageSizeSelect(option);
                }}
                style={{
                  display: "inline-flex",
                  padding: 0,
                  margin: 0,
                  borderWidth: 0,
                  backgroundColor: "transparent",
                }}
                testId={
                  props.testId !== undefined
                    ? `${props.testId}-page-size-${String(option)}`
                    : undefined
                }
                type="button"
              >
                <SurfaceFrame
                  as="span"
                  emphasis={isSelected ? "soft" : "outline"}
                  radius={tokens.radii.sm}
                  state={isDisabled ? "disabled" : "rest"}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    height: buttonSize,
                    paddingInline: 8,
                    boxSizing: "border-box",
                  }}
                  tier="base"
                  tone={isSelected ? tone : "neutral"}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily,
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: resolveFontWeight(
                        isSelected
                          ? config.typography.weights.semibold
                          : config.typography.weights.regular,
                      ),
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {`${String(option)}/page`}
                  </TextPrimitive>
                </SurfaceFrame>
              </PressablePrimitive>
            );
          })}
        </Box>
      ) : null}
    </Box>
  );
}
