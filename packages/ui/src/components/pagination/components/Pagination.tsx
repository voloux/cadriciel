import { useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MeasuredView,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  SurfaceRecipeController,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import {
  ButtonRadiusResolver,
  DomInteractionController,
  FieldPressController,
  FieldReachStyleResolver,
  InputSurfaceStyleResolver,
  MinimumWidth,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { PaginationController } from "../controllers/pagination_controller.js";
import { PaginationStyleResolver } from "../styles/pagination_style_resolver.js";

import type { ReactElement } from "react";

import type { PaginationProps } from "../types/pagination_props.js";
import type { PaginationState } from "../types/pagination_state.js";

export function Pagination(props: PaginationProps): ReactElement {
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction, reducedTransparency } = useVolouxContext();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const isDisabled = props.disabled === true;
  const currentAriaValue = props.ariaCurrent ?? "page";

  const modelOptions = {
    page: props.page,
    totalPages: props.totalPages,
    siblingCount: props.siblingCount,
    boundaryCount: props.boundaryCount,
    metrics: PaginationStyleResolver.resolveMetrics(tokens),
  };

  const [state, controller] = useMvcController<PaginationState, PaginationController>(
    () => new PaginationController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );

  const { onPageChange, onPageSizeChange } = props;
  const isCompact = props.compact === true || !state.fitsPages;

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const weights = PaginationStyleResolver.resolveFontWeights(config);
  const tone = props.tone ?? "brand";
  const isRtl = direction === "rtl";
  const jumpFill = InputSurfaceStyleResolver.resolveFill(config, config.defaults.input.emphasis);
  const { activeTokens: jumpTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis: config.defaults.input.emphasis,
    fill: jumpFill,
  });
  const buttonRadius = ButtonRadiusResolver.resolve(tokens, "sm");
  const buttonSize = tokens.controlHeights.sm;
  const jumpState = PaginationStyleResolver.resolveJumpState({
    isDisabled,
    jumpFocused: state.jumpFocused,
  });
  const canGoPrev = !isDisabled && state.clampedPage > 1;
  const canGoNext = !isDisabled && state.clampedPage < state.safeTotalPages;
  const pageSizeOptions = props.pageSizeOptions ?? [];

  // In a translucent button, glass would lose its blur, so it fades by itself.
  const isGlass = useMemo(
    () =>
      SurfaceRecipeController.resolve(tokens, {
        scheme,
        tier: "base",
        emphasis: "outline",
        tone: "neutral",
        state: "rest",
        reducedTransparency,
      }).backdropBlur > 0,
    [tokens, scheme, reducedTransparency],
  );

  const prevMotion = usePressMotion({
    pressed: state.pressedKey === "prev",
    hovered: state.hoveredKey === "prev",
    disabled: !canGoPrev,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion: isMotionReduced,
  });

  const nextMotion = usePressMotion({
    pressed: state.pressedKey === "next",
    hovered: state.hoveredKey === "next",
    disabled: !canGoNext,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion: isMotionReduced,
  });

  const pagePressMotion = usePressMotion({
    pressed: state.pressedKey?.startsWith("page-") === true,
    hovered: state.hoveredKey?.startsWith("page-") === true,
    disabled: isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion: isMotionReduced,
  });

  const rootStyle = useMemo(
    () => PaginationStyleResolver.resolveRootStyle({ tokens, fontFamily, style: props.style }),
    [tokens, fontFamily, props.style],
  );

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
          display: "grid",
          // The pages follow the width of the container, so they must not hold it open.
          gridTemplateColumns: "minmax(0, 1fr)",
          minWidth: 0,
          maxWidth: "100%",
        }}
      >
        {props.compact === true ? null : (
          <MeasuredView
            onMeasure={(rect) => {
              controller.measureRoom(rect.width);
            }}
            style={{ height: 0 }}
          >
            <MinimumWidth width={state.fullWidth} />
          </MeasuredView>
        )}
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            // Keeps the arrows in place while the numbers between them get longer.
            justifyContent: "space-between",
            gap: tokens.spacing["1"] ?? 4,
          }}
        >
          <PressablePrimitive
            ariaLabel={messages.previousPage}
            disabled={!canGoPrev}
            onHoverIn={() => {
              if (canGoPrev) {
                controller.setHoveredKey("prev");
              }
            }}
            onHoverOut={() => {
              controller.clearHoverAndPress("prev");
            }}
            onPress={() => {
              controller.goPrevious({
                disabled: isDisabled,
                onPageChange,
                onHaptic: haptics.trigger,
              });
            }}
            onPressIn={() => {
              if (canGoPrev) {
                controller.setPressedKey("prev");
              }
            }}
            onPressOut={() => {
              controller.clearPressedKey("prev");
            }}
            style={{
              display: "inline-flex",
              padding: 0,
              margin: 0,
              borderRadius: buttonRadius,
              borderWidth: 0,
              backgroundColor: "transparent",
              opacity: isGlass ? 1 : prevMotion.opacity,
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
              radius={buttonRadius}
              state={canGoPrev ? "rest" : "disabled"}
              style={{
                opacity: isGlass && canGoPrev ? prevMotion.opacity : undefined,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: buttonSize,
                height: buttonSize,
                paddingInline: tokens.spacing["1.5"] ?? 6,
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
                    state.hoveredKey === "prev" && canGoPrev && !isMotionReduced
                      ? `translateX(${isRtl ? 2 : -2}px)`
                      : "translateX(0)",
                  transition: !isMotionReduced
                    ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : undefined,
                }}
              >
                <Icon mirrorInRtl name="chevron-left" size="sm" />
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
                fontWeight: weights.medium,
                fontVariantNumeric: "tabular-nums",
                color: schemeTokens.foreground,
                paddingInline: tokens.spacing["2"] ?? 8,
                whiteSpace: "nowrap",
              }}
              testId={props.testId !== undefined ? `${props.testId}-compact-label` : undefined}
            >
              {`${String(state.clampedPage)} / ${String(state.safeTotalPages)}`}
            </TextPrimitive>
          ) : (
            state.windowEntries.map((entry) => {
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
                    <Icon name="three-dots" size="sm" />
                  </Box>
                );
              }

              const pageNumber = entry.value;
              const isCurrent = pageNumber === state.clampedPage;
              const isPagePressed = state.pressedKey === entry.key;
              const isPageHovered = state.hoveredKey === entry.key;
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
                      controller.setHoveredKey(entry.key);
                    }
                  }}
                  onHoverOut={() => {
                    controller.clearHoverAndPress(entry.key);
                  }}
                  onPress={() => {
                    controller.goToPage(pageNumber, {
                      disabled: isDisabled,
                      onPageChange,
                      onHaptic: haptics.trigger,
                    });
                  }}
                  onPressIn={() => {
                    if (!isDisabled) {
                      controller.setPressedKey(entry.key);
                    }
                  }}
                  onPressOut={() => {
                    controller.clearPressedKey(entry.key);
                  }}
                  style={{
                    display: "inline-flex",
                    minWidth: buttonSize,
                    padding: 0,
                    margin: 0,
                    borderRadius: buttonRadius,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    opacity: isPagePressed && !isGlass ? pagePressMotion.opacity : 1,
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
                    radius={buttonRadius}
                    state={isDisabled ? "disabled" : "rest"}
                    style={{
                      opacity: isPagePressed && isGlass ? pagePressMotion.opacity : undefined,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      minWidth: buttonSize,
                      height: buttonSize,
                      paddingInline: tokens.spacing["2"] ?? 8,
                      boxSizing: "border-box",
                      animation:
                        isCurrent && !isMotionReduced
                          ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                          : undefined,
                      transition: !isMotionReduced
                        ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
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
                        fontWeight: isCurrent ? weights.semibold : weights.regular,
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
            ariaLabel={messages.nextPage}
            disabled={!canGoNext}
            onHoverIn={() => {
              if (canGoNext) {
                controller.setHoveredKey("next");
              }
            }}
            onHoverOut={() => {
              controller.clearHoverAndPress("next");
            }}
            onPress={() => {
              controller.goNext({ disabled: isDisabled, onPageChange, onHaptic: haptics.trigger });
            }}
            onPressIn={() => {
              if (canGoNext) {
                controller.setPressedKey("next");
              }
            }}
            onPressOut={() => {
              controller.clearPressedKey("next");
            }}
            style={{
              display: "inline-flex",
              padding: 0,
              margin: 0,
              borderRadius: buttonRadius,
              borderWidth: 0,
              backgroundColor: "transparent",
              opacity: isGlass ? 1 : nextMotion.opacity,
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
              radius={buttonRadius}
              state={canGoNext ? "rest" : "disabled"}
              style={{
                opacity: isGlass && canGoNext ? nextMotion.opacity : undefined,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: buttonSize,
                height: buttonSize,
                paddingInline: tokens.spacing["1.5"] ?? 6,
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
                    state.hoveredKey === "next" && canGoNext && !isMotionReduced
                      ? `translateX(${isRtl ? -2 : 2}px)`
                      : "translateX(0)",
                  transition: !isMotionReduced
                    ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : undefined,
                }}
              >
                <Icon mirrorInRtl name="chevron-right" size="sm" />
              </TextPrimitive>
            </SurfaceFrame>
          </PressablePrimitive>
        </Box>
      </Box>

      {props.showJumpInput === true ? (
        <Box
          onKeyDown={DomInteractionController.keepEnter}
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
            fill={jumpFill}
            focused={state.jumpFocused}
            radius={InputSurfaceStyleResolver.resolvePartRadius(tokens, "sm")}
            ref={FieldPressController.observe}
            state={jumpState}
            style={PaginationStyleResolver.resolveJumpFrameStyle({
              tokens,
              config,
              schemeTokens,
              buttonSize,
              jumpState,
            })}
            tier="recessed"
            tone="neutral"
          >
            <TextInputPrimitive
              ariaLabel={messages.jumpToPage}
              disabled={isDisabled}
              enterKeyHint="go"
              inputMode="numeric"
              onBlur={() => {
                controller.setJumpFocused(false);
              }}
              onChangeText={(text) => {
                controller.setJumpDraft(text);
              }}
              onFocus={() => {
                controller.setJumpFocused(true);
              }}
              onSubmit={(rawValue) => {
                controller.submitJump(rawValue, {
                  disabled: isDisabled,
                  onPageChange,
                  onHaptic: haptics.trigger,
                });
              }}
              placeholder={String(state.clampedPage)}
              style={{
                width: "100%",
                borderWidth: 0,
                outline: "none",
                backgroundColor: "transparent",
                color: jumpTokens.foreground,
                fontFamily,
                fontSize: tokens.typography.sm.fontSize,
                fontVariantNumeric: "tabular-nums",
                textAlign: "center",
                ...FieldReachStyleResolver.resolve({
                  start: PaginationStyleResolver.resolveJumpPadding(tokens),
                  end: PaginationStyleResolver.resolveJumpPadding(tokens),
                }),
              }}
              testId={props.testId !== undefined ? `${props.testId}-jump-input` : undefined}
              value={state.jumpDraft}
            />
          </SurfaceFrame>
        </Box>
      ) : null}

      {pageSizeOptions.length > 0 ? (
        <Box
          ariaLabel={messages.itemsPerPage}
          role="group"
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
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
                  controller.selectPageSize(option, {
                    disabled: isDisabled,
                    pageSize: props.pageSize,
                    onPageSizeChange,
                    onHaptic: haptics.trigger,
                  });
                }}
                style={{
                  display: "inline-flex",
                  padding: 0,
                  margin: 0,
                  borderRadius: buttonRadius,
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
                  radius={buttonRadius}
                  state={isDisabled ? "disabled" : "rest"}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    height: buttonSize,
                    paddingInline: tokens.spacing["2"] ?? 8,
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
                      fontWeight: isSelected ? weights.semibold : weights.regular,
                      fontVariantNumeric: "tabular-nums",
                      ...UiLabelStyleResolver.resolveButton(config),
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
